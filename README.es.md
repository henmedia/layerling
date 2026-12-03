<div align="center">
  <table>
    <tr>
      <td width="145" align="center">
        <img src="apps/web/public/assets/layerling/layerling-logo.svg" width="110" alt="Logotipo de layerling">
      </td>
      <td>
        <h1 align="right">layerling</h1>
        <h3 align="right">CAD 3D sencillo para la impresión 3D</h3>
        <p align="right">
          Pon una forma, abre un orificio, redondea una arista e imprímelo. En el navegador, sin cuenta y sin saber de CAD.
        </p>
      </td>
    </tr>
  </table>

  <p>
    <a href="LICENSE"><img alt="Licencia GNU AGPLv3" src="https://img.shields.io/badge/licencia-AGPLv3-663399"></a>
    <img alt="Sin cuenta" src="https://img.shields.io/badge/sin%20cuenta-nada%20que%20registrar-dd7906">
    <img alt="Hecho para la impresión 3D" src="https://img.shields.io/badge/hecho%20para-impresión%203D-ff9e2c">
    <a href="#skill-mcp-de-layerling"><img alt="Manejable por una IA" src="https://img.shields.io/badge/manejable%20por%20IA-servidor%20MCP-16c0d4"></a>
  </p>

  <p><a href="README.md">English</a> · <a href="README.de.md">Deutsch</a> · <strong>Español</strong> · <a href="README.nl.md">Nederlands</a> · <a href="README.pl.md">Polski</a> · <a href="README.sv.md">Svenska</a> · <a href="README.ar.md">العربية</a> · <a href="README.ko.md">한국어</a> · <a href="README.ja.md">日本語</a> · <a href="README.zh-cn.md">简体中文</a> · <a href="README.zh-tw.md">繁體中文</a></p>
</div>

<p align="center">
  <img src="docs/media/screenshot-en.png" width="763" alt="layerling en el navegador">
</p>

<p align="center"><em>layerling en el navegador</em></p>

<p align="center"><a href="https://layerling.com/guia-es/index.html"><strong>Guía de usuario</strong></a>, paso a paso y con imágenes</p>

## Para quién es

Tienes una impresora 3D. Quieres una pieza que encaje en algo, no hacer carrera en el CAD.

layerling funciona como ya piensas: pones una forma en la placa, la arrastras hasta el tamaño que quieres, conviertes una segunda forma en orificio, agrupas las dos, exportas e imprimes. No hay nada que aprender antes de empezar ni **nada en lo que registrarse**: abres la página y construyes. Tus diseños se quedan de entrada en tu propio navegador: sin cuenta, sin nube, sin subir nada a ningún sitio. Si tienes tu propia copia, pueden vivir en cambio en una carpeta de tu servidor, y así todos los dispositivos de casa ven los mismos.

### ¿Vienes de Tinkercad?

layerling está un paso más allá de Tinkercad, camino de Fusion 360: se maneja igual, así que lo reconocerás todo (la placa, las formas, los sólidos y los orificios, agrupar y desagrupar, los conjuntos, Alt y arrastrar para copiar), pero no se detiene donde se detiene Tinkercad. Te esperan cosas que echabas de menos:

- **Chaflán y redondeo.** Elige una arista y achaflánala o redondéala: es lo que más pide la gente en cuanto una pieza impresa tiene que verse acabada o encajar en algo. Las aristas tratadas se pueden seguir cambiando: quita el tratamiento o pulsa Editar para cambiar su valor en las mismas aristas.
- **Vaciar, dividir, bocetos, roscas.** Vacía un cuerpo con una pared uniforme, divídelo con un plano, dibuja bocetos con longitudes y ángulos exactos y extrúyelos o haz con ellos un cuerpo de revolución, y añade tornillos, tuercas y orificios roscados.
- **Patrones y envolver.** Repite una forma en fila, en una cuadrícula de columnas y filas, en círculo o en espiral, o envuelve un dibujo o un texto alrededor de un cilindro.
- **Patrones de orificios.** Haz clic en una cara plana y reparte por ella orificios redondos, cuadrados, rectangulares, hexagonales o alargados, en cuadrícula o al tresbolillo, con separación, margen y profundidad: rejillas de ventilación, de altavoz y cestas en un solo paso.
- **Insertos roscados.** Haz clic en un punto de una cara plana o de una pared redonda y obtén el orificio para un inserto térmico (M2 a M8, 1/4-20 o un tamaño propio). La herramienta comprueba antes que la pared junto al orificio y la profundidad detrás bastan, y bloquea el orificio si no: un anillo verde significa adelante, uno rojo significa alto.
- **Escalar en porcentaje.** Agranda o reduce una o varias piezas en un porcentaje: juntas, para que la disposición crezca con ellas, o cada una en su sitio.
- **Igualar tamaños.** Mantén pulsado Alt sobre un punto de alineación y las piezas se estiran en vez de moverse: hasta el lado de otra pieza, o hasta su anchura, longitud o altura; por ejemplo, para cambiar una caja por un cilindro del mismo tamaño.
- **Espaciado igual.** Reparte piezas de distintos tamaños para que el espacio entre ellas sea el mismo en todas partes: entre las dos de los extremos, sobre una tabla con el mismo espacio en sus bordes, o fila a fila, como en un puzle de encajar; o escribe la separación.
- **Medir y mirar dentro.** Cinta métrica, reglas, una vista de sección que abre el modelo y un control deslizante del historial para volver a mirar estados anteriores.
- **Geometría de verdad por debajo.** layerling guarda formas CAD exactas, no solo una malla, así que una arista redondeada sigue siendo una arista redondeada, hasta en un archivo STEP para un programa de CAD completo.

No es un paquete de CAD completo: no tiene línea de tiempo paramétrica ni ensamblajes. Y puedes **tenerlo tú mismo**: instalarlo como aplicación (entonces arranca sin internet) o montar tu propia copia en Windows, en un NAS o en un servidor de casa; mira [Primeros pasos](#primeros-pasos).

> **Una IA puede construir contigo.** layerling trae un servidor MCP. Un cliente de IA como Antigravity, Claude o Codex ve una
> pestaña abierta del editor y trabaja en ella: añade formas, cambia medidas, agrupa, corta, redondea aristas, lee la escena
> y hace fotos de la vista. Tú describes la pieza, la IA la construye y tú lo ves pasar e intervienes cuando quieras. Todo
> funciona en tu equipo, sin que nada salga del navegador; la configuración está en [Skill MCP de layerling](#skill-mcp-de-layerling).
>
> Lo más fácil para configurarlo: dale a tu asistente de IA el enlace a este proyecto y pídele que lo prepare todo.

## Qué hace

### Construir

- **Una placa de verdad**: cuadrícula, ajuste, tiradores para mover, cambiar el tamaño y girar, y un panel con los números exactos cuando los necesitas.
- **Escribir la posición**: la tarjeta Posición coloca un cuerpo en una X, una Y y una Z exactas, medidas desde su centro o desde sus aristas izquierda y delantera, y las piezas se pueden aparcar junto a la placa, como en Tinkercad.
- **Flechas de los ejes**: unas flechas roja, verde y azul en la esquina delantera izquierda de la placa muestran X, Y y Z en el sentido en que cuentan los números, como en Bambu Studio y OrcaSlicer; se pueden desactivar en los ajustes.
- **Un punto de giro que se queda**: fija un punto de giro para un cuerpo y se queda con ese cuerpo: se mueve, gira y escala con él, se guarda y se puede escribir como X, Y y Z o arrastrar con el ratón, ajustándose a esquinas y puntos medios de aristas, o con Mayús al centro de una cara (el eje de un pasador, la punta de un cono, incluso a través de cuerpos transparentes); para bisagras y articulaciones.
- **Luz y sombras a tu gusto**: contraste del sombreado, intensidad y suavidad de las sombras, y dirección y altura de la luz, hasta justo encima como en Tinkercad, todo en los ajustes. El botón «Aspecto clásico» deja de una vez colores, cuadrícula y luz como allí, y las líneas más oscuras de la cuadrícula pueden ir cada centímetro y con un color propio.
- **Modo rápido**: para ordenadores más lentos, un interruptor en los ajustes apaga las sombras, las líneas de las aristas y la inercia de la cámara, y dibuja la vista a la resolución de la pantalla; la inercia de la cámara también se puede apagar por separado, para que la vista se pare en cuanto sueltas.
- **Alinear caras y ver los ángulos**: la herramienta Alinear caras lleva una cara de una pieza contra una cara de otra, en contacto o a ras, con una separación si quieres, o pone un orificio o un pasador en el eje de otro orificio; un cuerpo girado muestra sus ángulos respecto a X, Y y Z bajo la selección, y la tarjeta Rotación de sus ajustes los admite como números. Si quieres, en el mismo paso quedan además centradas una sobre otra.
- **Ajustar a otras formas**: al moverla, una forma engancha sus aristas o su centro a las aristas y los centros de las formas que la rodean, con una línea guía, para que las piezas queden a ras sin escribir números. Alt durante el arrastre lo pausa; Mayús mantiene el movimiento en un eje, y Alt pulsado desde el principio arrastra una copia, como en Tinkercad.
- **Posar sobre caras**: como Cruise en Tinkercad, una forma nueva se apoya en la cara que hay bajo el puntero, también en las inclinadas, y C levanta la selección y la posa del mismo modo sobre otra cara. Con Mayús pulsada al posarla se hunde en cambio, vertical y con la parte de arriba a ras de la cara, por ejemplo para un avellanado o un escariado.
- **Puntos de referencia**: con clic derecho en un cuerpo marcas su centro, sus esquinas o los puntos medios de sus aristas con puntos que no se imprimen y a los que se ajustan las formas que arrastras; arrastra un punto o escribe sus coordenadas, y las marcas se guardan con el diseño. La cinta métrica puede marcar el punto medio de una medida; por ejemplo, el centro de un orificio redondo.
- **Transportador**: el transportador de la barra de vista mide el ángulo en un vértice con tres clics, o entre dos caras planas (un chaflán de 45° da 45° · 135°); se ajusta a esquinas y aristas como la cinta métrica y sigue a los cuerpos.
- **Barra de medición**: la cinta métrica, la escuadra, el transportador y la vista de sección pueden estar en su propia barra, que se mueve y se pliega, y la barra de vista se puede ocultar.
- **Patties, una placa con patrón**: una placa como plantilla, sello o molde con uno de catorce patrones, entre ellos un panel perforado, con contorno redondo, rectangular, de abanico, polígono o estrella, aberturas inclinadas y chaflán de impresión.
- **Puzle GridFlock**: una base Gridfinity dividida para la impresora se puede unir a presión con pequeñas pestañas, sin conectores ni clips aparte.
- **Notas que la IA lee**: marca *Para la IA* en una nota y un agente de IA en el puente MCP la recibe como encargo: lee la nota, hace el trabajo y responde debajo de tu texto. También puede poner notas propias en el modelo, para preguntar o informar de algo en un punto.
- **Ayuda interactiva**: pulsa Mayús+F1 o el signo de interrogación del grupo Ayuda y haz clic en cualquier botón, campo o ventana: una ventanita muestra la parte de la guía de usuario que habla de él y la abre si se lo pides.
- **Búsqueda de comandos**: pulsa Ctrl+K y escribe una herramienta, una forma o una orden («fillet», «mirror», «cylinder») para ir directamente a ella; entiende palabras en inglés y en alemán y muestra el atajo de teclado junto a cada entrada.
- **Búsqueda en los ajustes**: escribe «zoom» o «modo oscuro» encima de las áreas de la ventana de ajustes y los ajustes que coinciden aparecen juntos, de todas las áreas, listos para cambiarlos.
- **Tus propias teclas**: asigna cualquier comando de la búsqueda de comandos a una tecla que elijas, en la ventana de atajos de teclado; así centrar en el plano de trabajo, el panel de formas o tu forma favorita quedan a una tecla.
- **Tu propia cinta**: quita de la cinta, en los ajustes (Aspecto), los grupos y botones que nunca usas; la búsqueda de comandos y las teclas los siguen ejecutando, y el orden de la cinta no cambia.
- **Favoritos**: haz clic derecho en cualquier botón de la cinta o en una forma de la biblioteca para ponerlo en un grupo de favoritos junto a Archivo; arrastra ese grupo a la vista y flotará allí como una barra que puedes plegar, mover y estirar de una columna a una fila.
- **Modo concentración**: en la pantalla pequeña de un portátil, oculta la fila del título y el pie de página del editor con un botón o con Ctrl+Mayús+F; una barra pequeña sobre la vista conserva las pestañas, la página de inicio, la búsqueda de comandos y los ajustes. También aparece solo mientras el navegador está en pantalla completa (F11).
- **Nivel de detalle**: un control en la barra de vista oculta paso a paso las ayudas alrededor del modelo, de las notas y los rótulos a las distancias, medidas, flechas de los ejes y la cuadrícula; mantén pulsada V para verlo todo un momento. El editor y el boceto tienen cada uno el suyo
- **Vista del historial**: vuelve a mirar cualquier estado anterior del proyecto con un control deslizante, sin cambiar nada; exporta ese estado o empieza un proyecto nuevo a partir de él. Aportado por @rmpel. Deshacer y Rehacer dicen en su descripción emergente qué paso deshacen, con su medida («Aristas redondeadas: Caja (5 mm)»), y una lista en la vista del historial nombra cada paso para saltar a cualquiera de ellos con un clic.
- **Milímetros o pulgadas**: con las unidades imperiales cada medida se muestra en pulgadas, como fracciones al estilo de Tinkercad (1 5/8) o con decimales, la cuadrícula de ajuste va de 1/64 a 1 pulgada y la cuadrícula de la placa se dibuja en pulgadas.
- **La cama de tu impresora**: elige una de más de 230 impresoras habituales y la placa toma su tamaño, redonda en una impresora delta como una FLSun. Su nombre y su volumen de impresión aparecen en la esquina del plano de trabajo (un interruptor de los ajustes oculta esto y el nombre del diseño) y sale un aviso cuando un cuerpo se pasa del borde.
- **Varias placas de impresión**: un diseño que necesita más de una placa para imprimirse recibe placas una al lado de otra, tan grandes como el plano de trabajo: un cuerpo pertenece a la placa sobre la que está, «Repartir en placas» coloca las piezas fila a fila y añade placas según haga falta, cada placa se comprueba por separado frente a la impresora, y la exportación escribe una placa, todas o un archivo por placa en un ZIP, para imprimirlas una tras otra.
- **Voladizos y filamento**: «Mostrar voladizos» raya cada cara con más de 45° de inclinación (o el ángulo de tu impresora) que necesitaría soportes, y la ventana de exportación muestra el volumen, el peso y los metros de filamento antes de laminar.
- **Comprobar impresión y Análisis de impresión**: Comprobar impresión dice en una sola ventana qué saldría mal al imprimir: paredes demasiado finas para la boquilla, piezas flotantes, una pieza que se apoya en demasiado poco, voladizos y mallas abiertas. Análisis de impresión corta las piezas en capas a la altura de capa de tu laminador y enumera lo que encuentra de abajo arriba, cada hallazgo con lo que ayuda; un clic en uno abre la vista de capas en esa capa, con el lugar pintado. No es una vista previa del laminador.
- **Nervio de soporte**: imprime una pieza inclinada sobre una arista sin los soportes del laminador; haz clic en su cara inferior y un nervio fino se levanta debajo, a una pequeña distancia, sobre un pie ovalado, con puentes de exactamente una capa de alto y una línea de ancho que sujetan la pieza y se rompen después; boquilla y capas como en tu laminador.
- **Puentes de plantilla**: imprime una plantilla con un texto que la atraviesa: el centro de letras como la o, la a y la b recibe pequeños puentes hacia la placa, tan anchos y tan altos como indiques (a ras del fondo, en el medio o arriba), agrupados con la placa como cajas normales que puedes mover o eliminar. Si cambias el texto, vuelve a ejecutarlo y los puentes se crean de nuevo.
- **Biblioteca de formas**: cajas, cilindros, cápsulas (con un extremo más pequeño si hace falta, por ejemplo para un protector de correa), esferas, conos, conos curvos (como una trompeta o una cúpula), pirámides, cuñas, texto, tejados, semiesferas, paraboloides, toroides, tubos, transiciones de un contorno a otro (por ejemplo, de cuadrado a redondo, macizas o con pared, rectas o abriéndose con suavidad, retorcidas o con la tapa inclinada, o pasando por hasta doce secciones intermedias), prismas de tres a veinticuatro lados, muelles helicoidales y muelles planos (con ondas redondas, en zigzag o cuadradas, y un ojal o una lengüeta en cada extremo), una bisagra que se imprime montada (con orificios para tornillos o como bisagra de nudillos), torretas para insertos térmicos o tornillos autorroscantes (M2 a M5, #2-56 a 1/4-20), clips de encaje con su tope, nervios y cartelas, cajas de Gridfinity (cada compartimento se puede subdividir, a lo ancho y en profundidad) y sus placas base, empuñaduras moleteadas (rectas, cruzadas o redondas), aberturas para conectores USB-C, Micro-USB, USB-A, HDMI (también Mini y Micro), DisplayPort y RJ45, con holgura adicional si hace falta, en la pared de una caja, placas SBC a tamaño real para construir una caja a su alrededor (Raspberry Pi 5, 4, 3 B+ y Zero 2 W, BIGTREETECH Pi; agrupadas como orificio, recortan las aberturas de sus conectores), ventiladores radiales y axiales a tamaño real cuyas aberturas atraviesan una pared, y más. Una placa con patrón hace plantillas, sellos y moldes a partir de trece patrones o de una figura propia.
- **Jarrones, macetas y pantallas de lámpara**: una forma Jarrón propia, con forma del cuerpo, sección (también dibujada) y una segunda sección hacia la que transformarse, giro, patrones, orificios de drenaje, un pie, un plato y una tapa, maciza para el modo jarrón del laminador o hueca. Una tapa de tetera es la parte de arriba del propio jarrón, y las estrías y la torsión siguen a través de la junta. Aportado por @marcus040473.
- **Roscas que encajan**: varillas roscadas, tornillos con cabeza cilíndrica, avellanada, hexagonal, cuadrada, con brida, de mariposa o de estrella y huella hexagonal, Torx, Phillips, ranurada o Robertson (cuadrada) (diámetro de la cabeza, tamaño y profundidad de la huella a tu medida, y si quieres un collar entre la cabeza y la rosca, o encima de una tuerca), tuercas hexagonales, cuadradas, con brida, de mariposa y de estrella, arandelas según ISO 7089, arandelas embellecedoras (rosetas) para tornillos avellanados y orificios roscados. Los escariados y los avellanados toman las medidas del orificio de paso y de la cabeza de un tamaño de tornillo (ISO 273, DIN 974-1, ISO 15065), y un hexágono se convierte en el alojamiento de una tuerca ISO 4032. De M2 a M12, UNC/UNF desde el n.º 4 hasta una pulgada y las roscas de tubo Whitworth de G1/16 a G4 (ISO 228-1) se eligen directamente, igual que las roscas de tubo cónicas NPT de 1/16" a 4" (ASME B1.20.1), o pon tú el diámetro y el paso, también a izquierdas; un tamaño en pulgadas o G pide hilos por pulgada en vez de milímetros. Los extremos admiten un chaflán, y un orificio roscado es un cortador: suéltalo en una pieza, agrupa y el orificio sale roscado.
- **Engranajes que engranan**: engranajes rectos, helicoidales, en espiga y cónicos, coronas dentadas y cremalleras con dientes de evolvente, definidos por módulo y número de dientes como en un generador de engranajes, con ángulo de presión y holgura para imprimir, o con dientes redondos, más tolerantes en engranajes pequeños impresos y suaves al tacto en los pomos. Selecciona dos engranajes y el panel da la distancia entre centros a la que engranan.
- **Juntas Hirth**: un disco con dientes en V que salen del centro; una copia volteada encaja en él en cualquier múltiplo de un diente y se centra sola, para bisagras regulables, cabezas de trípode y pomos con posiciones. Ajusta el número de dientes, su altura y el taladro central; es un cuerpo exacto para las herramientas de aristas y para STEP.
- **Poleas GT2**: una polea dentada para una correa GT2 de 2 mm, con el auténtico perfil de diente GT2 hecho de arcos. Ajustas el número de dientes (cualquiera de 10 a 200, no solo los tamaños que se venden), el ancho de la correa, las pestañas, el cubo y el agujero; el diámetro se deduce de los dientes. Es un cuerpo exacto para las herramientas de aristas y STEP.
- **Sólidos y orificios**: convierte formas en cortadores y agrúpalas en la geometría final. Editar grupo (**E**) deja sueltas las piezas de un grupo para cambiarlas y lo vuelve a construir con Listo, también un grupo dentro de otro, tan hondo como llegue el diseño.
- **Grupos multicolor**: un grupo puede mostrar cada pieza con su propio color, también después de abrirle orificios, y la exportación a 3MF u OBJ conserva esos colores, para que el laminador asigne las piezas a los filamentos.
- **Pintar**: colorea partes de un cuerpo directamente en el diseño, como en los laminadores: rellena una cara, pon una mancha redonda, pinta con un pincel cuyo ancho sigue la presión de un lápiz, pinta una franja horizontal alrededor del cuerpo a una altura, rodea una zona con un lazo o deja que el lazo magnético encuentre el borde a lo largo de un pliegue de la superficie, el contorno o la pintura que ya hay. Rellenar huecos da a las manchitas sueltas el color que las rodea; una exportación a 3MF conserva la pintura para OrcaSlicer, Bambu Studio y PrusaSlicer.
- **Conjunto**: Ctrl+B mantiene juntas las piezas como los conjuntos de Tinkercad: se mueven, giran y escalan como una sola, pero conservan sus colores y siguen siendo cuerpos separados en la exportación; muy práctico para impresiones multicolor.
- **Intersección**: deja solo lo que tienen en común dos o más sólidos seleccionados, o donde se solapan sólidos y orificios.
- **Envolvente**: envuelve las formas seleccionadas en su envolvente convexa, el cuerpo más pequeño sin entrantes que las rodea a todas: una semiesfera sobre un cilindro se convierte en una cúpula, y cuatro postes en una caja con las esquinas redondeadas. Los orificios de la selección se recortan después.
- **Cortador de galletas**: una pared y un reborde plano alrededor del contorno de un boceto o de un SVG, o de aquello sobre lo que se apoya una forma, desde una sola ventanita; el interior de una e o de una a recibe su propia pared, sujeta por puentes al reborde o por una placa sobre todo el contorno, con pequeños redondeos para que las partes finas no se rompan, y si se hace más bajo, solo marca un texto en la masa en vez de recortarlo. El contorno se refleja, para que el texto y los logotipos salgan de la masa al derecho, y la pared acaba en un filo de corte fino. El grosor de pared, el filo, la altura y el reborde son los modos de relleno del boceto, así que cada uno se puede cambiar después.
- **Articulaciones flexi**: corta un cuerpo plano que hayas dibujado tú (un pez, una serpiente o un dragón) en eslabones con una articulación impresa en su sitio en cada corte: un nudillo vertical con conos de 45° alojado en un hueco del eslabón siguiente, para que la figura se mueva nada más imprimirla, sin soportes ni montaje. Se pueden ajustar el número de articulaciones, la holgura, el giro y el tamaño de la articulación. O los eslabones se pliegan arriba y abajo, como un llavero flexi: cada corte se convierte en una bisagra plana de nudillos con conos, atravesando el cuerpo a media altura.
- **Transición entre bocetos**: dos bocetos o SVG importados se convierten en un cuerpo exacto, con el contorno del de abajo en la base y el del de arriba en la parte superior, y paredes rectas entre ellos: un embudo, una transición de cuadrado a redondo o, con dos anillos, un marco que se estrecha. Editar grupo vuelve a abrir los dos bocetos.
- **Dividir**: corta sólidos u orificios en dos con un plano; un cuerpo vaciado conserva su cavidad. Gira el plano para un corte en ángulo, arrastra su flecha o apóyalo en cualquier cara con «Elegir cara». Un grupo dividido sin conectores se convierte en dos grupos que conservan sus piezas. En piezas huecas como un tubo largo, un encaje une las mitades: un anillo alrededor de la abertura que entra en la otra mitad y deja liso el interior.

### Afinar

- **Chaflán y redondeo**: achaflana o redondea cualquier arista de un sólido, o vacía una arista recta como redondeo cóncavo, como las esquinas rebajadas de una caja, y quita o cambia el tratamiento más adelante.
- **Bocetos**: dibuja contornos con líneas, curvas y formas ya hechas, dibuja a mano alzada con lápiz, dedo o ratón (la línea se convierte en pocos puntos editables), fija las líneas por longitud y ángulo mientras dibujas («50<30»; Mayús ajusta en pasos de 15°), escribe longitudes, ángulos, tamaños y la posición de un contorno, un punto o un asa de curva seleccionados (en cualquier campo numérico valen sumas como «60+12.5»), redondea o achaflana esquinas, ajústate a los contornos de otros cuerpos, dibuja líneas de construcción a las que ajustarte, y extrúyelos, haz con ellos un cuerpo de revolución o bárrelos a lo largo de una trayectoria para obtener cuerpos exactos. Una revolución con paso enrolla el contorno en una sola hebra helicoidal continua en vez de anillos, como el filamento en una bobina. Un boceto también se puede construir como trazo: un contorno cerrado se convierte en un marco, por dentro, por fuera o centrado en la línea, y una línea abierta en una franja con extremos planos, cuadrados o redondos. Un dibujo o una foto colocados debajo del boceto se calcan en líneas de boceto con un clic, su parte oscura o su parte clara, con el umbral que elijas.
- **Vaciar**: convierte un cuerpo en paredes de un mismo grosor, abierto por los lados que elijas (arriba, abajo, delante, detrás, izquierda, derecha, en cualquier combinación) o cerrado; para cajas, vasos y carcasas. Una caja abierta por arriba puede llevar un fondo Gridfinity, con orificios para imanes o para tornillos avellanados en sus zócalos. Sin separadores puede hacer una bandeja suelta sencilla para sacarla; en una caja abierta por delante y por arriba, esa bandeja es un cajón, con un pomo redondo o una barra de agarre para tirar de él. Los apoyos para estantes también van en una caja abierta por delante, como en una librería.
- **Pendiente y estrechamiento a lo largo**: baja la parte superior de una caja, un cilindro, un polígono, un tubo, una cuña o un tejado redondo hacia un extremo, o los lados de todos ellos menos el tubo hacia dentro en un extremo, en recto o en curva, con un número o con un punto en el extremo: un tejado que cae a lo largo, una rampa, el extremo biselado de un tubo, la proa de un barco. Una pendiente sigue siendo exacta para chaflanes, redondeos y STEP, y lo mismo una caja, una cuña o un tejado redondo estrechados. Aportado por @plazmabokor.
- **Tapas**: la tapa para una caja, una maceta o una bandeja abierta por arriba, a partir de su propio contorno, redondo o anguloso: encajada en la abertura, puesta por fuera, abrazando la pared por los dos lados como un táper o apoyada encima, con ajuste justo, normal u holgado (0,1; 0,2 o 0,3 mm por lado) o con la holgura que tú digas, grosor de la tapa y profundidad y pared del labio. Sale junto al cuerpo, volteada con la placa hacia abajo, lista para imprimir sin soportes. La tapa sigue a su caja cuando cambian los compartimentos o el tamaño, puede llevar un rótulo para cada compartimento, y los separadores pueden ser un inserto suelto. Puede cerrarse con clips o cierres impresos en la caja, entre ellos cierres de palanca como los de un maletín de herramientas y pestillos giratorios como los de un armario.
- **Molde y matriz**: convierte un cuerpo en un molde para reproducirlo por colada: dos mitades impresas con llaves de centrado, bebedero y respiraderos, un marco para verter silicona alrededor del original o una bandeja abierta. La dirección de apertura viene propuesta (o pones la que quieras), las contrasalidas se pintan de rojo y el material de colada fija la contracción. O haz un punzón y una matriz para estampar cuero, cartulina o lámina, con un modo de relieve que copia en el punzón el relieve de una moneda o un logotipo. También un molde fino de piel de silicona, un molde con núcleo para macetas y tazas, cajas para medios moldes y la indicación de qué mezclar.
- **Desfasar y recortar**: haz crecer o encoger un cuerpo exacto por todas sus caras entre 0,01 y 10 mm, o solo hacia los lados para que conserve su altura, para la holgura de un ajuste a presión o de un encaje elástico, o recorta una pieza de otra con una holgura alrededor en un solo paso, sin que la pieza se mueva de su sitio. Con **Conservar ambas piezas** la pieza es solo una forma de corte: el cuerpo queda partido en dos en su sitio, la parte con el hueco y el trozo que había dentro.
- **Troquelar**: corta el contorno de un cuerpo en línea recta a través de otro, a lo largo de X, Y o Z, esté donde esté el troquel delante: la silueta de una tetera a través de un cartel, un logotipo a través de una tapa. El troquel se queda para moverlo y reutilizarlo, una holgura deja pasar una pieza impresa y la abertura es un cuerpo de boceto exacto.
- **Comprobar holguras**: antes de imprimir piezas que deben moverse, una bisagra impresa ya montada, un juguete flexi, una tapa en su caja, comprueba la selección o todos los objetos visibles par a par: si se solapan, se tocan, quedan demasiado justas o bien frente a un hueco mínimo que tú fijas, entre capas o una junto a otra; un clic en un par muestra el sitio. De @marcus040473.
- **Textura de superficie**: aplica un relieve a cualquier cuerpo, para que agarre mejor o por estética: estrías, moleteado, panal, bultos, celdas de Voronoi, ladrillos, punto de lana, cuerda, cestería, fibra de carbono, corteza de árbol, veta de madera, grietas, una imagen como mapa de alturas, en mosaico o aplicada una sola vez, o un texto, alrededor de cuerpos redondos o en plano a lo largo de un eje. Hasta seis dibujos en un mismo cuerpo, cada uno en sus propias caras: ladrillos en las paredes y moleteado arriba. Para imprimir en dos colores, el patrón también puede convertirse en una pieza propia, con su propio color. De @marcus040473.
- **Eliminar cara**: haz clic en las caras de un redondeo, un orificio o un saliente y elimínalas: las caras de alrededor crecen hasta cerrar el hueco y el cuerpo sigue siendo exacto para más redondeos y para exportar a STEP.
- **Formas personalizadas**: guarda los cuerpos que necesitas una y otra vez arriba del todo en la biblioteca de formas e insértalos en cualquier diseño con un clic o arrastrándolos; en el navegador, o con el almacenamiento compartido del servidor para todos los dispositivos. «Hacer copia de seguridad» se las lleva también.
- **Patrón de orificios**: perfora una cara plana de un cuerpo: elige la cara, escoge orificios redondos, cuadrados, rectangulares, hexagonales o alargados, ajusta el tamaño, la separación, la cuadrícula o el tresbolillo, el margen hasta el borde y la profundidad (a través de toda la pieza o hasta una profundidad dada) y mira los orificios en una vista previa antes de crearlos. Siguen siendo orificios normales agrupados con el cuerpo, así que al desagrupar quedan libres otra vez.
- **Inserto roscado**: el orificio para un inserto térmico: elige el tamaño, haz clic en el punto de una cara plana o en la pared redonda de un cilindro o un tubo, y un anillo muestra si el cuerpo tiene la pared junto al orificio y la profundidad detrás que necesita el inserto. El orificio se crea como un cilindro exacto agrupado con el cuerpo.
- **Alojamiento para imán**: un alojamiento para un imán redondo con un pocillo más estrecho para el pegamento debajo: haz clic en un punto de una cara plana o de una pared redonda, y un anillo muestra en verde o en rojo si bastan la pared de al lado y la profundidad de detrás. También recorta el alojamiento correspondiente en la pieza que se junta con ella, y Dividir ofrece imanes como conectores.
- **Canal para cable**: un túnel redondo a través de un cuerpo para un cable o el hilo de un LED: haz clic donde entra y donde sale, y layerling encuentra el camino por el centro del cuerpo, con la pared y la curva mínima que indiques.
- **Cara**: empuja hacia fuera una cara plana de un cuerpo o abre un hueco en ella: elige la cara, escoge «Hacia fuera» o «Hacia dentro», ajusta un margen desde el borde, un radio de esquina y la profundidad, y mira el resultado en una vista previa. Funciona también con STL importados, y lo que añade sigue siendo un cuerpo de boceto normal agrupado con el cuerpo.
- **Envolver alrededor de un cilindro**: coloca un dibujo SVG, un logotipo o unas letras en la pared de un vaso o de un tubo, en relieve o grabados, y céntralos en el cilindro.

### Archivos

- **Tus propias fuentes**: usa cualquier fuente TrueType, OpenType o WOFF para el texto o, en Chrome y Edge, una fuente instalada en el ordenador. Un diseño guarda solo los contornos de la A a la Z, de la a a la z y de las demás letras que usa, así que se abre en cualquier sitio. El árabe y el hebreo se escriben de derecha a izquierda, y las letras árabes se enlazan.
- **Trae tus propios modelos**: importa STL, OBJ, 3MF, STEP, SVG o DXF y construye a su alrededor. El contorno de una pieza en DXF, tal como lo envía un taller de corte láser o un proveedor, llega como un cuerpo con sus orificios como orificios propios, y los arcos y círculos se mantienen exactos. Un SVG llega como cuerpo de boceto: una superficie, un trazo por fuera o por dentro de sus líneas, una silueta sin sus huecos o el dibujo ensanchado por todo su contorno; juntos, un cortador de galletas a partir de un solo archivo, o las capas de un logotipo multicolor. La forma Texto tiene los mismos modos de relleno, puede redondear o achaflanar sus letras arriba, abajo (una ranura en V cuando el texto recorta) o en ambos extremos, y puede apilar sus letras de arriba abajo; la biblioteca de formas trae una placa con nombre (un texto en capas de colores para una impresión multicolor, con un orificio de llavero opcional, la arista de las letras redondeada o achaflanada y una incrustación plana que hunde cada color en una sola cara plana, impresa boca abajo) y una placa con icono (un icono SVG en las mismas capas de colores, con una cantidad y «tantas como quepan» para llenar una cama). Un OBJ con colores (de layerling, o de Tinkercad como ZIP con su `.mtl`) o un 3MF con colores, incluidos los proyectos de laminador, llega como un cuerpo por color, y un 3MF con varios objetos, como un cuerpo por objeto. Un interruptor en la ventana de importación deja cada STL, OBJ o 3MF donde lo coloca su archivo, para que encajen las piezas de un modelo exportado en archivos separados. Un archivo STEP con varios sólidos llega como un cuerpo por sólido, con su nombre y su color.
- **Etiquetas con reverso, a partir de cualquier imagen**: las etiquetas de nombre y de icono admiten un texto en la cara inferior, un número de teléfono para un llavero perdido, hundido o relleno a ras con un color. Una etiqueta de icono se hace a partir de un SVG, un PNG o un JPG, y tú indicas el ancho de la etiqueta terminada.
- **Piezas giradas**: mantén pulsada **J** y las flechas, el arrastre y los tiradores mueven una pieza girada o inclinada a lo largo de sus propios ejes en vez de los de la cuadrícula. La tarjeta Rotación pone todos los ángulos a 0 con un clic, o toma la posición actual de una malla importada como su nuevo cero.
- **Mallas hechas exactas**: un STL, OBJ o 3MF de Printables o Thingiverse son solo triángulos; Hacer exacto encuentra sus planos, cilindros, conos, esferas y toros y lo reconstruye como un cuerpo CAD exacto, de modo que un taladro es un cilindro real: los redondeos y chaflanes siguen aristas limpias, las caras se pueden borrar y STEP lleva las caras reales. Simplificar malla conserva exactas las aristas vivas y los bordes de los agujeros mientras aligera las caras planas.
- **Exporta lo que pida tu laminador**: STL, 3MF con nombres y colores u OBJ con colores, de la selección o de toda la escena (las piezas ocultas se quedan fuera), además de STEP si el diseño tiene que seguir su camino en un programa de CAD completo, y la vista superior como SVG o como DXF con arcos y círculos exactos para una cortadora láser, con puentes de plantilla opcionales que sujetan el centro de una o o de una b. PNG guarda una imagen limpia de la vista, al doble de resolución y con fondo transparente si quieres. Una aplicación que muestre el editor dentro, como un complemento de un laminador, puede recibir el archivo directamente.
- **Exportar un plano**: selecciona una pieza, o quita la selección para todo el diseño visible, y elige **Exportar → Plano → PDF o SVG**. Genera el alzado, la planta y el perfil derecho en disposición de primer diedro (sistema europeo) sobre una hoja técnica con marco, números de zona y un cajetín abajo a la derecha, con las cotas generales, las aristas ocultas y tablas de diámetro y posición para los taladros circulares alineados con los ejes. Las vistas van a escala 1:1 en milímetros; la hoja usa el formato ISO apaisado más pequeño en el que quepan (o uno personalizado más grande). Imprímela al **100 % / tamaño real**. Las posiciones se miden desde la esquina inferior izquierda del contorno de cada vista. Las tablas de orificios usan la geometría nominal de la malla y no acotan por sí solas orificios inclinados o no circulares, roscas, profundidades ni tolerancias. El motor de proyección está adaptado del trabajo de planos de [Cadverix-3D](https://github.com/WC3D/Cadverix-3D).
- **Aviso de actualización**: en el programa publicado, una página abierta se da cuenta sola de que hay una versión nueva y ofrece guardar y recargar, con la lista de novedades.
- **Eliminar varios diseños a la vez**: **Seleccionar**, en la página de inicio, elige diseños con un clic en sus tarjetas (o todos), y una sola pregunta elimina toda la selección; también funciona en la carpeta del servidor.
- **Carpetas para tus diseños**: ordena los diseños de la página de inicio en carpetas (y carpetas dentro de carpetas) arrastrándolos o con «Mover a…»; la búsqueda mira en todas, y «Hacer copia de seguridad» las conserva. **Descripción**, en el menú de una tarjeta, guarda unas líneas sobre el diseño, como su tamaño, el material o si ya está impreso; al pasar el ratón por la tarjeta se ven a su lado, con formato (funciona Markdown).
- **Proyectos como archivos**: guarda un proyecto entero, con historial, bocetos y grupos, como archivo `.lyl` y sigue en otro sitio. En Chrome y Edge eliges tú la carpeta y Ctrl+S vuelve a guardar en ese mismo archivo; los demás navegadores lo descargan. Los archivos `.skf` de versiones anteriores se siguen abriendo; al guardar, se escribe un `.lyl` a su lado.
- **Versiones anteriores**: antes de que Guardar sobrescriba un archivo `.lyl`, layerling conserva el archivo tal como era y, mientras trabajas, un estado del diseño cada pocos minutos; cada versión se vuelve a abrir como diseño nuevo. Cuántas se conservan lo decides en Ajustes → Copias de seguridad, y en Chrome y Edge también pueden ir a una carpeta tuya. Un aviso en la página de inicio y en el editor te recuerda hacer una copia de todos los diseños en un archivo y guardarlo en un segundo lugar: tus diseños, tu copia. En Chrome y Edge, Guardar pregunta antes si el archivo se ha cambiado en otro sitio desde que lo abriste, por ejemplo en un segundo ordenador mediante una carpeta sincronizada.
- **Informe de error**: un enlace en el pie de página guarda un ZIP con el diseño como `.lyl` y un texto con la versión, el navegador y los últimos mensajes, listo para adjuntarlo en el foro o en GitHub, que no aceptan un `.lyl` suelto.
- **Diseños que reconoces**: cada diseño con su miniatura, en tu navegador o en la carpeta del servidor.
- **Adjuntos**: guarda dentro del diseño notas, una foto de la pieza impresa o una hoja de datos: los archivos `.md` y `.txt`, las imágenes `.png`, `.jpg` y `.webp` y los PDF viajan con el archivo `.lyl`. El ojo abre un texto o una imagen en una ventana; un PDF se descarga. SVG no se admite, porque puede llevar scripts.

### Visualización

- **Perspectiva o de frente**: cambia entre la vista normal y una plana, ortográfica, con el botón del cubo que hay junto a los controles de zoom, o pulsando **O**. Se conservan la dirección desde la que miras y el encuadre.
- **Girar la vista desde el cubo**: arrastrar el cubo de vista gira la vista como el botón derecho del ratón, o con un dedo en una tableta; un clic sigue saltando a esa cara, y un clic en una esquina o una arista mira desde ahí. Las teclas **1**–**6** también saltan, y **Mayús+1**–**6** además hacen zoom a la selección.
- **Cuatro vistas guardadas por diseño**: **Mayús+7**, **8**, **9** o **0** guarda la vista tal como está (ángulo, desplazamiento, zoom), y la tecla sola la recupera. Cada diseño guarda las suyas, y un archivo `.lyl` guardado se las lleva consigo.
- **Mirar de frente al plano de trabajo**: **P**, o el botón junto a Colocar plano de trabajo en la barra de vista, gira la vista de frente al plano de trabajo, también sobre una cara inclinada, con su origen en el centro.
- **El cubo de vista en cualquier esquina**: **Ajustes > Aspecto > Posición del cubo** pone el cubo arriba a la izquierda, arriba a la derecha, abajo a la izquierda o abajo a la derecha; en cualquier esquina que no sea la de arriba a la izquierda, la barra de vista sube a su sitio.
- **En tu idioma**: el programa y su guía de usuario están en inglés, alemán y otros 23 idiomas; la lista de idiomas está arriba del todo a la derecha.
- **Mirar desde abajo**: el ojo sobre una cuadrícula de la barra de vista oculta la placa, para ver la parte de abajo de un diseño sin que estorbe.
- **Una segunda vista en su propia ventana**: un botón de la barra de vista abre una segunda ventana que muestra el mismo diseño a través de una cámara propia, con su propio cubo de vista y su propia barra de vista, y sigue cada cambio. Se abre donde la dejaste la última vez.
- **Los paneles donde quieras**: la lista de objetos, los ajustes, la vista de sección, la cinta métrica y los paneles de las herramientas de aristas, vaciado y patrones se mueven por su barra de título y vuelven a abrirse ahí; un doble clic los acopla.
- **Menú del clic derecho**: un clic derecho corto sobre un cuerpo muestra las órdenes más usadas: duplicar, orificio o sólido, agrupar, chaflán, redondeo y vaciar para un cuerpo, reflejar y escalar en porcentaje, ocultar, bloquear, bloquear la forma (sigue moviéndose, girando y agrupándose, pero conserva su tamaño y sus ajustes), bajar al plano de trabajo y eliminar. Arrastrar con el botón derecho sigue girando la vista.
- **Ocultar los demás e invertir la selección**: para trabajar en unas pocas piezas muy dentro de un diseño, selecciónalas y oculta todo lo demás en un solo paso (menú del clic derecho o menú Visibilidad; Ctrl+Z o Ctrl+Mayús+H lo recupera), o invierte la selección para que queden seleccionadas todas las demás piezas visibles.
- **Vista de sección**: abre la vista por un plano perpendicular a X, Y o Z para ver paredes, cavidades y piezas que encajan entre sí, con un control deslizante grueso y otro fino. Solo se corta la vista: el diseño y todas las exportaciones quedan enteros. El corte se raya como en un plano, y un cuerpo dentro de otro con el rayado al revés; también se puede rellenar liso o dejar abierto. «Sección como SVG» guarda el propio corte a escala 1:1, para un láser o una plantilla; «Medir» lee el grosor de las paredes y las holguras directamente sobre el corte, ajustándose en perpendicular a la pared, y «Boceto desde el corte» empieza un boceto justo en el corte con sus contornos dentro (los orificios como círculos exactos), para una tapa, un inserto o una junta que encaje.
- **Plano de trabajo en cualquier cara**: pulsa W y haz clic en una cara para construir sobre ella; un clic cerca de una esquina lo pone justo en la esquina, cerca de una arista lo pone en la arista con la cuadrícula a lo largo de ella, y en la placa vacía, donde hagas clic. Un ojo oculta el plano para ver despejado mientras sigue aplicándose. Una IA también puede ponerlo en una cara.
- **Botones del ratón como en tu laminador, y ratón 3D**: en los ajustes, los botones del ratón pueden funcionar como en Bambu Studio y OrcaSlicer: arrastrar con el botón izquierdo sobre un espacio vacío gira la vista, el botón derecho la desplaza y Mayús con el botón izquierdo dibuja el recuadro de selección. Un SpaceMouse u otro ratón 3D gira, desplaza y acerca la vista en Chrome y Edge una vez conectado allí.
- **En una tableta**: un dedo trabaja en el diseño exactamente igual que el botón izquierdo del ratón: toca para seleccionar, arrastra para mover y arrastra sobre un espacio vacío para un recuadro de selección. **Dos dedos son para la vista**: sepáralos o júntalos para hacer zoom y muévelos a la vez para desplazar el plano de trabajo. Al apoyar un segundo dedo se deshace lo que el primero hubiera empezado, así que un pellizco nunca empuja una pieza. Girar la vista no tiene un gesto propio; la barra de vista lleva un interruptor para ello, que solo aparece en pantallas táctiles, y mientras está activado un dedo orbita en vez de seleccionar. Los campos numéricos te dan su valor entero al tocarlos, listo para sobrescribirlo, porque un teclado numérico no tiene flechas para mover el cursor. Un dedo alcanza los puntos de boceto, las líneas, los tiradores, los puntos de medida y las aristas desde un poco más lejos que el ratón, pero **en una tableta la mejor herramienta es un lápiz**: es más fino y no tapa aquello a lo que apuntas.

### Vídeos

Hechos por otros, no por este proyecto:

<!-- videos:start -->
- [Layerling Tutorials](https://www.youtube.com/playlist?list=PLZ-ZWS0D1JIk) – HL ModTech (inglés). Una lista de reproducción de un usuario de Tinkercad, por ahora con una presentación de layerling de unos 23 minutos (un CAD gratuito en el navegador que amplía Tinkercad), un repaso más a fondo de sus funciones y una breve actualización sobre roscas impresas.
- [Layerling – Playlist](https://www.youtube.com/playlist?list=PLCsBmX2kOGWs) – Making Layers (inglés). Una serie sobre layerling, por ahora con «Tinkercad alternative / upgrade? Introducing Layerling!», una presentación para quien viene de Tinkercad, y «Layerling Sketch Tools!», sobre las herramientas de boceto.
- [Layerling](https://www.youtube.com/playlist?list=PLYqVFeqYBrPE) – TECHNOBENTO (inglés). Una lista de reproducción sobre layerling, por ahora con «A new way to sketch in Layerling».
- [Layerling CAD Videos](https://www.youtube.com/playlist?list=PLc09BHr_6nn8) – Printology (inglés). Una lista de reproducción sobre layerling, por ahora con «I'm 100% In on Layerling - The Next Big Free CAD» y «Layerling Features That Blow Tinkercad Out Of The Water».
- [I Tried Layerling After Tinkercad… Is It REALLY Better?](https://youtu.be/5DpOxdoNwqs) – Maker Mates Studio 3D Printing (inglés). Alguien que viene de Tinkercad prueba layerling y compara los dos.
- [Print by Layer](https://www.youtube.com/playlist?list=PLejZBz4L7CGQ) – Print N Repeat (inglés). Una lista de reproducción sobre layerling, por ahora con «The EASIEST Way to Design Hinges in Layerling» y «The EASIEST Way to 3D Model Threads!».
- [LAYERLING TUTORIAL](https://www.youtube.com/playlist?list=PLeO8WpNAyBw8) – 3D BOE (alemán). Una lista de reproducción en alemán para empezar y para practicar: lo básico y el vaciado, además de proyectos paso a paso como cajas con tapa, bisagra y cierre, botellas con tapón de rosca, llaveros, piezas de ajedrez y cortadores de galletas.
- [Começando no Layerling](https://www.youtube.com/playlist?list=PLb1yAFnn3_K0) – Oficina 3D Maker (portugués). Una lista de reproducción en portugués para empezar, hasta ahora con cinco vídeos: los primeros pasos en el modelado 3D, conocer layerling en el navegador, crear un jarrón, paredes huecas, tapas y chaflanes, y Combinar y los patrones de agujeros.
- [Layerling en español | Del primer contacto al proyecto completo](https://www.youtube.com/playlist?list=PLVWA8wsStnyw) – Random Maker (español). Una lista de reproducción, desde el primer contacto con layerling hasta proyectos completos: en qué se diferencia de Tinkercad, la comparación punto por punto y cómo pasar proyectos de uno a otro.
- [Proyectos en Layerling](https://www.youtube.com/playlist?list=PLTEdmvVC2bxs) – Fulcro 1900 (español). Una lista de reproducción con proyectos en layerling, por ahora con una presentación de layerling como herramienta gratuita más completa que Tinkercad, accesorios para escritorio (tres modelos), una carcasa para móvil y una varilla roscada, tuerca y tornillo.
- [Layerling](https://www.youtube.com/playlist?list=PLQuXPoMXTnRQ) – Werkplaats Marc (neerlandés). Una lista de reproducción sobre layerling, por ahora con un primer vistazo para usuarios de Tinkercad («Layerling - De Gratis Tussenstap van Tinkercad naar Fusion 360») y un tutorial de bocetos: calcar una foto, revolución y barrido a lo largo de un camino («Schetsen Uitgelegd»).
<!-- videos:end -->

## Primeros pasos

Lo más rápido es la versión publicada. Nada que instalar, nada en lo que registrarse: ábrela y construye:

**https://layerling.com/**

El resto de este apartado trata de tener tu propia copia: en tu ordenador, o en una máquina del taller que todo el mundo abre en su navegador. Se sirva desde donde se sirva la aplicación, no se envía nada a nadie: los diseños se quedan en el navegador en el que se hicieron (o en la carpeta del servidor que tú mismo configures) y las exportaciones se descargan directamente en el ordenador de cada persona.

### Inicio rápido en Windows

¿No has usado nunca un terminal? En un equipo con Windows 11 (o un Windows 10 actualizado) sin nada instalado todavía, abre
**PowerShell** (búscalo en el menú Inicio; no hacen falta permisos de administrador) y pega esta línea:

```powershell
irm https://raw.githubusercontent.com/henmedia/layerling/main/scripts/windows-quickstart.ps1 | iex
```

Instala Git y Node.js si faltan, descarga layerling en `%USERPROFILE%\layerling` y lo abre en tu navegador en
`http://127.0.0.1:3000/`. Deja abierta la ventana de PowerShell mientras usas layerling; `Ctrl+C` en esa ventana lo
detiene.

Vuelve a ejecutar exactamente la misma línea cada vez que quieras **actualizar** layerling: ve que la carpeta ya existe
y trae la última versión en vez de descargarlo otra vez. El propio script está en
[`scripts/windows-quickstart.ps1`](scripts/windows-quickstart.ps1), así que puedes leer exactamente lo que hace antes de
ejecutarlo, o descargarlo y ejecutarlo en tu equipo en vez de pasárselo a PowerShell con una tubería.

#### Volver a abrirlo más tarde

La línea de arriba también deja en tu escritorio un acceso directo llamado **«Start layerling»**. Haz doble clic en él
cada vez que quieras volver a abrir layerling: sin PowerShell, sin reinstalar y sin volver a descargar; solo arranca el
servidor y se abre el navegador por sí solo. Además, **primero actualiza layerling** (si la carpeta no tiene cambios
tuyos) y abre el navegador solo cuando el servidor está listo de verdad. La ventana dice qué encontró la comprobación, por ejemplo «layerling is up to date - version 1.183.0». Si layerling ya está en marcha, no arranca un
segundo servidor ni actualiza por debajo del que está funcionando: solo abre la página. ¿Querías layerling en otro sitio,
por ejemplo en otra unidad? Ejecuta el script con la carpeta que quieras:

```powershell
& ([scriptblock]::Create((irm https://raw.githubusercontent.com/henmedia/layerling/main/scripts/windows-quickstart.ps1))) -InstallPath "D:\3DPrinter\Layerling"
```

Si tu acceso directo lo creó una versión anterior del script, ejecuta la línea una vez más; sustituye el acceso directo por el nuevo.

¿Prefieres hacerlo a mano? Abre PowerShell y ejecuta:

```powershell
cd $env:USERPROFILE\layerling
npm run dev
```

y abre tú mismo `http://127.0.0.1:3000/`. En cualquier caso, `Ctrl+C` en esa ventana lo detiene.

### Inicio rápido en macOS

En un Mac, abre la app **Terminal** (pulsa Cmd+Espacio, escribe `Terminal` y pulsa Intro) y pega esta línea:

```bash
curl -fsSL https://raw.githubusercontent.com/henmedia/layerling/main/scripts/mac-quickstart.sh | sh
```

Necesita Git y Node.js 22.18 o posterior. Si falta alguno, el script dice qué instalar (macOS ofrece las herramientas de desarrollo con Git en una ventana; Node.js viene como instalador de [nodejs.org](https://nodejs.org); con Homebrew los instala él mismo) y se detiene, para que puedas ejecutar la misma línea de nuevo. Después descarga layerling en `~/layerling`, pone **"Start layerling"** en tu escritorio y abre layerling en tu navegador en `http://127.0.0.1:3000/`. Deja abierta la ventana de Terminal mientras usas layerling; `Ctrl+C` en esa ventana lo detiene.

Ejecuta la misma línea de nuevo cuando quieras **actualizar**: la carpeta existente se conserva y, al arrancar, layerling descarga primero la última versión. El script está en [`scripts/mac-quickstart.sh`](scripts/mac-quickstart.sh), así que puedes leer lo que hace antes de ejecutarlo. Para otra carpeta: `LAYERLING_DIR=~/3D/layerling sh mac-quickstart.sh` (después de descargar el script). Todavía no se ha probado en un Mac real; si algo falla, cuéntanoslo en las discusiones.

### Docker

Para tener layerling en un ordenador, un NAS (Synology, Unraid, etc.) o un servidor de casa sin instalar Node.js, usa la imagen ya hecha **`henmedia/layerling`** de Docker Hub (también en **`ghcr.io/henmedia/layerling`**, que es la misma imagen). Cada versión la publica para amd64 y arm64 (Raspberry Pi, NAS con ARM) con su número de versión y como `latest`. La aplicación escucha en el puerto **3000**.

¿Nuevo en Docker? [Ejecutar layerling en Docker, paso a paso (en inglés)](docs/docker/en/docker-step-by-step.md) empieza desde cero en Windows, macOS o Linux: instala Docker, inicia layerling y guarda tus diseños como archivos en una carpeta de tu ordenador.

Lo más rápido es una sola orden:

```bash
docker run -d --name layerling -p 3000:3000 -v layerling-thumbnails:/app/.codex/project-thumbnails --restart unless-stopped ghcr.io/henmedia/layerling:latest
```

La opción `-v` guarda las miniaturas de la página de inicio en un volumen de Docker llamado `layerling-thumbnails`, para que sobrevivan a una actualización; sin ella quedan dentro del contenedor y se pierden cada vez que se vuelve a crear (a los diseños no les afecta: viven en el navegador o en la carpeta del servidor). En un NAS con gestor de contenedores (Container Manager de Synology, Unraid, Portainer), busca `henmedia/layerling` en su registro (Docker Hub) o escribe `henmedia/layerling:latest`, asigna el puerto 3000 y añade un volumen para `/app/.codex/project-thumbnails`. Para actualizar, vuelve a descargar la imagen y crea de nuevo el contenedor (o deja que lo haga Watchtower). En **Unraid**, layerling también está en la tienda Community Applications: busca «Layerling» e instálalo con unos pocos clics; la plantilla, que mantiene [jbat66](https://github.com/jbat66/unraid-templates), ya configura el almacenamiento del servidor en un recurso compartido de Unraid.

Las etiquetas de la imagen son números de versión sin más, **sin «v»**: `ghcr.io/henmedia/layerling:1.42.0`, mientras que la versión de GitHub se llama `v1.42.0`. Un `pull` solo trae la imagen nueva; un contenedor que ya existe sigue ejecutando la antigua hasta que se elimina y se vuelve a crear:

```bash
docker pull ghcr.io/henmedia/layerling:latest
docker stop layerling
docker rm layerling
docker run -d --name layerling -p 3000:3000 -v layerling-thumbnails:/app/.codex/project-thumbnails --restart unless-stopped ghcr.io/henmedia/layerling:latest
```

`docker inspect layerling | grep image.version` muestra qué versión ejecuta de verdad el contenedor. Si montaste una carpeta para el almacenamiento del servidor, vuelve a añadir la misma opción `-v`.

Si prefieres construir tú la imagen, usa el [`Dockerfile`](docker/Dockerfile) y el [`compose.yml`](docker/compose.yml) incluidos:

1. **Instala Docker.** En Windows o macOS, instala y arranca [Docker Desktop](https://www.docker.com/products/docker-desktop/). En Linux o en un NAS necesitas Docker con Compose (`docker compose` o el `docker-compose` independiente).
2. **Consigue los archivos.** Descarga el repositorio como ZIP ([Code → Download ZIP](https://github.com/henmedia/layerling/archive/refs/heads/main.zip)) y descomprímelo, o clónalo:
   ```bash
   git clone https://github.com/henmedia/layerling.git
   cd layerling
   ```
3. **Arráncalo.** Abre un terminal en la carpeta del proyecto (por ejemplo, PowerShell en Windows) y ejecuta:
   ```bash
   docker compose -f docker/compose.yml up -d --build
   ```
   Con el antiguo programa independiente, escribe `docker-compose` en vez de `docker compose`. Docker construye la imagen y ejecuta el contenedor en segundo plano (`-d`); la primera construcción tarda unos 2–3 minutos. Sin `--build`, la misma orden descarga en cambio la imagen ya hecha.
4. **Ábrelo.** En el mismo ordenador, en **`http://localhost:3000/`**; desde otros dispositivos de tu red, en **`http://<IP-DE-TU-SERVIDOR>:3000/`**.

Órdenes del día a día:

- **Detener:** `docker compose -f docker/compose.yml down`
- **Volver a arrancar:** `docker compose -f docker/compose.yml up -d`
- **Actualizar** (después de traer código nuevo o descomprimir un ZIP nuevo): `docker compose -f docker/compose.yml up -d --build`; con la imagen ya hecha, `docker compose -f docker/compose.yml pull` y después `up -d`

**Instalarlo como aplicación y usarlo sin conexión requiere https y la exportación estática.** Un navegador instala una aplicación y la guarda para usarla sin conexión solo en `https://` o en `localhost`; en una dirección `http://192.168.x.x:3000` normal no ofrece ninguna de las dos cosas (layerling oculta ahí su sugerencia de instalación). Incluso con https, los archivos para usarlo sin conexión (`sw.js`) solo se escriben en la exportación estática (mira [Alojamiento estático](#alojamiento-estático-archivos-en-un-servidor-web)), no en esta imagen, que ejecuta la versión de servidor. Para instalarlo y usarlo sin conexión en una red, sirve la exportación estática por https; para tener una dirección https delante del contenedor, usa un proxy inverso como Caddy o nginx con un certificado (por ejemplo, de mkcert).

La imagen ejecuta `node apps/web/server.js` en modo de producción, así que el puente MCP está desactivado salvo que lo actives (mira [Conectar un cliente de IA a una copia en un NAS o servidor](#conectar-un-cliente-de-ia-a-una-copia-en-un-nas-o-servidor)). Para ofrecer una carpeta de proyectos compartida, monta un directorio con permiso de escritura y pon en `LAYERLING_SHARED_PROJECTS_DIR`, en `compose.yml`, la ruta dentro del contenedor en la que está montado; por ejemplo, `./shared-projects:/shared-projects` con `LAYERLING_SHARED_PROJECTS_DIR: "/shared-projects"` (mira [Diseños compartidos en una red](#diseños-compartidos-en-una-red)). El contenedor se ejecuta como el usuario con el número 999, así que ese usuario tiene que poder escribir en la carpeta: `sudo chown 999:999 ./shared-projects`, o añade `user: "1000:1000"` al servicio (tus propios números de usuario y grupo, que muestran `id -u` e `id -g`) para que el contenedor se ejecute como tú. Si no, la carpeta aparece en la página de inicio, pero no se puede guardar nada en ella. Después de cambiarlo, ejecuta `docker compose up -d`: `docker compose restart` mantiene el ajuste antiguo. `docker exec <contenedor> printenv LAYERLING_SHARED_PROJECTS_DIR` muestra el que está en uso.

Para guardar todos los diseños en esa carpeta y ninguno en el navegador, hay una guía completa en inglés y alemán, con su propio archivo compose y un script de actualización que comprueba la configuración, hace una copia de seguridad de la carpeta y deshace una actualización fallida: [docs/docker](docs/docker/README.md), escrita por Jürgen Keller. Con `LAYERLING_NEW_DESIGNS_ON_SERVER: "always"`, todo lo que crea un diseño va a la carpeta del servidor: la tarjeta «Crear nuevo diseño 3D», abrir o importar un archivo, restaurar una copia de seguridad (con sus carpetas), duplicar y un estado sacado del historial; y «Nueva carpeta», en la página de inicio, crea una carpeta en el servidor.

Para elegir el tema de colores que se ve en la primera visita, pon `LAYERLING_DEFAULT_THEME` a `system`, `light`, `dark` o `graphite` (de la misma forma, en `compose.yml` o en el entorno de `npm run start`). Quien ya haya abierto layerling antes conserva el tema que tiene su navegador, y cualquiera puede seguir cambiándolo con el selector de tema. Sin el ajuste, el tema sigue al del sistema. Una copia servida como archivos sin más no tiene servidor que lo lea, así que ahí no se aplica.

Para una clase o un taller con niños, `LAYERLING_SIMPLE_MODE` arranca layerling en su modo sencillo: la cinta se queda con las herramientas que usa un taller, la biblioteca de formas con una lista corta, los botones se hacen más grandes y la página de inicio muestra los diseños y nada de novedades, ni texto de bienvenida, ni enlaces que salgan de layerling. `true` es el punto de partida para quien no haya elegido (los ajustes tienen un interruptor, y para salir del modo hay que mantener pulsado un botón dos segundos); `always` vale para todos y quita el interruptor. Un enlace que termina en `?mode=simple` lo activa en el dispositivo que lo abre, y `?mode=full` lo vuelve a desactivar. Se configura igual que los demás, y una copia servida como archivos sin más no tiene servidor que lo lea (el enlace y el ajuste siguen funcionando ahí).

Con la carpeta compartida activada, `LAYERLING_NEW_DESIGNS_ON_SERVER` hace que los diseños nuevos empiecen en el servidor: `true` es el punto de partida para quien no haya elegido (puede desmarcar **Diseños nuevos en el servidor** en la página de inicio); `always` vale para todos y bloquea la casilla. Se configura igual, y una copia servida como archivos sin más no tiene servidor que lo lea.

Detrás de un proxy inverso con un dominio, el proxy tiene que pasar las cabeceras `Host` y `X-Forwarded-Proto` originales (nginx: `proxy_set_header Host $host;` y `proxy_set_header X-Forwarded-Proto $scheme;`); si no, al guardar en el servidor sale el error «Los diseños del servidor solo aceptan peticiones de este sitio.». Si el proxy reescribe el host y no puedes cambiarlo, pon la dirección que usa la gente en `LAYERLING_ALLOWED_ORIGINS` (separadas por comas; por ejemplo, `https://layerling.example.com`).

### Alojamiento estático: archivos en un servidor web

Cualquier servidor web puede servir layerling como archivos sin más; no hace falta que ejecute Node.js. Construye los archivos una vez en un ordenador que tenga Node.js (mira [Qué necesitas](#qué-necesitas)):

```bash
npm install
npm run export
```

El sitio terminado está en **`apps/web/.next-export/`**. Copia el **contenido** de esa carpeta (no la carpeta en sí) en la raíz de documentos del servidor web, de modo que `index.html` quede directamente en ella.

Cuatro cosas que conviene saber:

- **layerling necesita una dirección propia.** Los archivos se refieren unos a otros con rutas que empiezan en la raíz (`/_next/...`), así que layerling tiene que servirse en la raíz de una dirección, como `https://layerling.example.com/` o `http://192.168.0.5:8080/`. No funciona en una subcarpeta (`https://example.com/layerling/`) ni se puede abrir desde el disco (`file://`). Si solo ves un bloque de texto sin ningún estilo, no se han cargado los archivos de scripts y estilos: abre las herramientas de desarrollo del navegador (F12), busca en la pestaña Red entradas `/_next/...` en rojo y compara su dirección con el sitio donde pusiste los archivos.
- **Hay que servir las carpetas que empiezan por guion bajo.** Algunos servidores las ocultan (GitHub Pages lo hace si no hay un archivo `.nojekyll`, por ejemplo), y `_next` contiene todo el programa.
- **Una prueba rápida en tu propio ordenador:** `npx serve apps/web/.next-export` y abre la dirección que muestra.
- **Instalarlo como aplicación y usarlo sin conexión requiere https.** La exportación lleva los archivos para usarlo sin conexión (`sw.js`), pero un navegador solo los usa en una dirección `https://` o en `localhost`, no en una dirección `http://` normal de tu red.

### Perfiles del editor

Un perfil del editor opcional cambia la cinta 3D y algunas opciones de herramientas en esta página. Para probar el [perfil de ejemplo](docs/examples/editor-profile.json) en una copia local:

```sh
LAYERLING_EDITOR_PROFILE="$(cat docs/examples/editor-profile.json)" npm run dev
```

Abre el editor, añade una caja y selecciónala. La cinta sencilla usa el tamaño de iconos habitual. **Comprobar impresión** está visible, y **Tapa** y **Articulaciones flexi** están ocultas. Abre **Redondeo** para ver un radio inicial de 2 mm en una caja lo bastante grande para ello. La opción **Solo aristas visibles** está oculta y activada.

- `version` debe ser `1`. Un `base` opcional con `simple` o `full` elige esa disposición para esta página, por delante de la elección del navegador y del valor predeterminado del servidor Node. Si lo omites, se mantiene el cambio de modo habitual.
- Pon `enlargeInSimpleMode: false` para que la barra de herramientas, el menú de formas y los controles tengan el mismo tamaño que en el modo completo. El tamaño de la barra de herramientas elegido en el navegador sigue valiendo.
- En `tools`, `visible: true` o `false` sustituye a la disposición para las herramientas de las secciones portapapeles, historial, combinar, modificar y organizar de la cinta 3D, y también para `import`. Usa el ID de la herramienta (el atributo `data-layerling-tool` de los botones normales de la cinta). Los ajustes de la cinta pueden seguir ocultando o reordenando las herramientas que ofrece el perfil activo. Una herramienta visible sigue necesitando la selección habitual. Las entradas desconocidas no tienen efecto.
- En `tools.fillet.options`, `amount.default` es un radio en milímetros. Un radio recordado válido tiene prioridad, y se usa el valor inicial propio de la herramienta cuando ninguno de los dos cabe en el cuerpo. `onlyVisibleEdges` acepta `visible`, un `default` booleano y `locked`. Un bloqueo necesita un valor predeterminado y tiene prioridad sobre el valor recordado.
- Los perfiles afectan a la cinta y a las opciones de los diálogos relacionados. Los menús contextuales, los atajos de teclado, las formas y la cámara se comportan como siempre. Para el acceso a los proyectos, usa la autorización del host.

La variable `LAYERLING_EDITOR_PROFILE` la lee el layout cuando se genera el HTML. Defínela antes de arrancar el servidor de desarrollo o de construir el HTML de producción, también para una exportación estática. Los hosts que generan el HTML por su cuenta pueden poner en su lugar un único `<script type="application/json" id="layerling-editor-profile">…</script>` en la cabecera del documento, antes de los scripts de layerling. Escribe cada `<` literal del JSON serializado como `\u003c`. Los perfiles no dependen de los archivos de proyecto ni de los ajustes del navegador, y se leen una vez en cada carga de la página. Para perfiles por cuenta, sirve el HTML personalizado desde una página privada y sin caché, fuera de la caché sin conexión del service worker estático, por ejemplo con un punto de entrada PHP.

### Diseños compartidos en una red

layerling en sí son solo archivos, así que la carpeta compartida necesita en el servidor algo que pueda escribir. Hay dos formas y te basta con una: **Node o Docker** (este apartado, con `LAYERLING_SHARED_PROJECTS_DIR`) o **un servidor web normal con PHP** (la carpeta `store`, más abajo). Un servidor web que sirve los archivos sin ninguno de los dos (`npx serve`, nginx o Apache sin PHP) muestra layerling sin problemas, pero no tiene carpeta en el servidor.

Si ejecutas layerling con `npm run dev` o `npm run start` en una máquina que otras personas abren en su navegador, puede ofrecer una
carpeta compartida para diseños `.lyl`. `npm run start` sirve lo que hizo `npm run build`, así que ejecuta eso una vez antes. Apunta `LAYERLING_SHARED_PROJECTS_DIR` a un directorio en el que pueda escribir el usuario que arranca layerling (una carpeta bajo `/srv` suele ser de root: crea una tuya o cambia su propietario) y arranca:

```bash
LAYERLING_SHARED_PROJECTS_DIR=/srv/layerling-projects npm run start
```

La página de inicio muestra entonces, junto a los diseños de tu navegador, una carpeta llamada **En el servidor**. Ábrela y
estarás en esa carpeta: **Nuevo diseño** crea uno ahí mismo, **Nueva carpeta** crea una subcarpeta y una ruta bajo el
título dice dónde estás. Una tarjeta `..` lleva hacia fuera, y **Volver a los diseños de este navegador**, a la izquierda de los botones, vuelve a los diseños de este navegador. Los diseños se mueven arrastrándolos a una carpeta, a esa tarjeta o a un tramo de la
ruta, o con **Mover a…** en su menú. Un diseño de tu navegador pasa al servidor del mismo modo: arrastra su
tarjeta a la carpeta del servidor.

Dos botones de la página de inicio ahorran el trabajo de mover los diseños de uno en uno: **Pasar todos al servidor** mueve de una vez todos los diseños de este navegador a la carpeta del servidor, y la casilla **Diseños nuevos en el servidor** hace que cada diseño nuevo empiece en la carpeta del servidor, para que se guarde allí desde el primer cambio. Un diseño cuyo nombre ya está ocupado en el servidor se queda en el navegador.

El cuadro de búsqueda de arriba busca en toda la carpeta del servidor, no solo en la que estás. Cada resultado dice
qué carpeta lo contiene, y esa carpeta es un botón: un clic y estás allí, con la búsqueda borrada. Las carpetas
también se encuentran por su nombre. Mientras buscas, la tarjeta del servidor en la página de inicio dice cuántas
coincidencias te esperan allí.

**Duplicar**, en el menú de un diseño, hace una copia. En el servidor se copia el propio archivo, junto al original y
con un nombre libre, imagen incluida: no se vuelve a empaquetar nada, así que la copia lleva exactamente la geometría del original. En
tu navegador, la copia se convierte en un diseño propio, con las mismas formas, el mismo historial y su propia miniatura,
y no pertenece a nadie en el servidor.

Un diseño que vive en el servidor se guarda allí solo, cinco segundos después del último cambio y cuando sales del
editor. Las miniaturas van junto a los archivos, en `.thumbnails`, igual que las descripciones de los diseños. Los diseños que solo están en tu navegador se quedan ahí, sin tocar.

Las formas personalizadas guardadas en el servidor van a una carpeta llamada `Custom shapes` arriba del todo en el almacenamiento, cada una como un `.lyl` con su
imagen. layerling la crea con la primera de esas formas; es una carpeta normal, así que aparece en la página de inicio y
una forma de ella se abre y se guarda como cualquier diseño. Ni la vía de Node ni `store.php` necesitan nada más para ello.

Los ajustes guardados con «Fijar por defecto para diseños nuevos» en los ajustes del espacio de trabajo también se guardan en el almacenamiento, como `.settings/default.json`
(una carpeta oculta que la página de inicio no muestra). Un navegador que ha perdido los suyos, porque se borraron sus datos o porque es
otro navegador, los recoge al cargar la página de inicio, así que un diseño nuevo vuelve a empezar con ellos. Hay unos ajustes por defecto para
todo el almacenamiento; ganan los últimos guardados en cualquier navegador. Elimina el archivo para volver a los de cada navegador.

Abrir un diseño del servidor te da una copia de trabajo local y privada. Al volver a guardarlo, primero se comprueba la revisión en el
servidor; si otra persona ha cambiado el archivo entretanto, layerling se niega a sobrescribirlo y te pide que recargues o que guardes
con otro nombre. Esto es almacenamiento compartido de archivos, no edición simultánea.

Detrás de un proxy inverso con autenticación (como Authelia, oauth2-proxy, Cloudflare Access o la autenticación básica HTTP), pon en `LAYERLING_USER_HEADER` la cabecera que pone tu proxy (por ejemplo, `LAYERLING_USER_HEADER=X-Forwarded-Email` o, en Apache, `SetEnv LAYERLING_USER_HEADER Remote-User`) para separar los diseños de cada usuario en `.users/<usuario>/`. Esto solo es seguro cuando a layerling únicamente se puede llegar a través del proxy, para que nadie pueda enviar cabeceras arbitrarias directamente al servidor.

#### Sin Node: la carpeta `store`

Una instalación servida como exportación estática (archivos sin más en un servidor web) no puede escribir nada por sí sola. Para ese caso,
`store.php` viaja con la exportación. Crea junto a `index.html` una carpeta llamada `store` en la que pueda escribir el servidor web,
y layerling ofrece el mismo almacenamiento compartido de arriba, carpetas incluidas. Sin la carpeta, la función sigue invisible,
y la guía breve del editor explica cómo activarla. El servidor web necesita PHP.

PHP limita de entrada lo que se puede subir (`upload_max_filesize` y `post_max_size`, unos pocos megabytes), y un diseño grande o una copia de seguridad de
muchos diseños puede ocupar más. `store.php` dice entonces con qué límite ha topado y en cuánto está; sube los dos en `php.ini` o, en la
imagen de Docker, con un archivo como `uploads.ini` en `/usr/local/etc/php/conf.d/` (`upload_max_filesize = 512M`, `post_max_size = 512M`).

La carpeta **no tiene inicio de sesión**: quien pueda llegar a la página puede leer, escribir y eliminar lo que hay en ella. En una red de casa o en
un taller, de eso se trata; en un sitio accesible desde internet, protégela o no la pongas.

Nada de la carpeta está pensado para abrirse por su dirección: layerling solo la lee y la escribe a través de `store.php`.
En Apache, `store.php` escribe en la carpeta un `.htaccess` que rechaza cualquier petición directa. Apache solo lo lee donde
`AllowOverride` se lo permite (lo predeterminado en Debian para `/var/www` es `None`, que lo ignora), y nginx y otros servidores no lo leen
nunca, así que ahí niega tú el acceso a `store/` (en Apache: `<Directory /var/www/html/store> Require all denied </Directory>`;
en nginx: `location /store/ { deny all; }`). `store.php` también comprueba cada exportación que guarda, así que un archivo que pudiera ejecutarse en un
navegador se rechaza de todos modos.

La carpeta también puede estar fuera de la raíz web, donde no llega ninguna dirección, haya `.htaccess` o no: pon en
`LAYERLING_SHARED_PROJECTS_DIR`, el mismo ajuste que lee el servidor de Node, su ruta; en Apache con
`SetEnv LAYERLING_SHARED_PROJECTS_DIR /var/layerling-projects`, en nginx con
`fastcgi_param LAYERLING_SHARED_PROJECTS_DIR /var/layerling-projects;` y en Docker como variable de entorno del
contenedor. Esa carpeta ocupa entonces el lugar de `store`; también tiene que existir y el servidor web tiene que poder escribir en ella.

Algo que hay que recordar al desplegar: si replicas la exportación con una opción que elimina todo lo que sobra (`rsync
--delete`, `robocopy /MIR`, `-delete` de WinSCP), excluye `store` expresamente, o cada actualización borrará los proyectos.

## Desarrollar layerling

Este es el camino si quieres cambiar el código.

### Qué necesitas

- Node.js 22.18 o posterior (los scripts de la guía y de las fuentes cargan directamente archivos TypeScript, y las versiones anteriores no pueden); la 24 también sirve, y es la que usa la imagen de Docker
- npm, que viene con Node.js

Comprueba tus versiones con `node -v` y `npm -v`. Si esas órdenes no funcionan, instala Node.js desde su web oficial
y vuelve a abrir el terminal.

### Instalar y arrancar

```bash
git clone https://github.com/henmedia/layerling.git
cd layerling
npm install
npm run dev
```

¿No tienes Git? Pulsa el botón verde **Code** de la página de GitHub, elige **Download ZIP**, descomprímelo, abre un terminal en la
carpeta descomprimida y empieza con `npm install`.

Luego abre `http://127.0.0.1:3000/`. Deja el terminal abierto mientras usas la aplicación; `Ctrl+C` detiene el servidor de desarrollo.

Para abrir el servidor de desarrollo desde otro ordenador por un nombre, como `http://myhost.local:3000/`, pon ese nombre en la variable de entorno `LAYERLING_ALLOWED_DEV_ORIGINS` antes de arrancar (varios nombres separados por comas; `*.local` para todos los que terminan en `.local`). Sin ella, el servidor de desarrollo solo responde a `localhost` y `127.0.0.1`. La exportación estática y `npm run start` no la necesitan.

En Linux y macOS, `scripts/start-layerling.sh` se encarga del arranque diario: primero actualiza la copia de trabajo (se lo salta si cambiaste archivos en ella), arranca el servidor, espera a que responda y luego abre el navegador. Ejecútalo desde cualquier sitio; por ejemplo, `~/layerling/scripts/start-layerling.sh`. Necesita Git y Node.js, como antes. Si layerling ya está en marcha en ese puerto, solo abre el navegador en vez de arrancar un segundo servidor. ¿El puerto 3000 lo ocupa otra cosa? Arráncalo con `PORT=3100 scripts/start-layerling.sh`. Se ha probado en Debian Linux (sin escritorio, así que el paso del navegador solo muestra la dirección) y en un terminal de Windows; en macOS está sin probar: si en tu sistema no se porta bien, cuéntanoslo en las discusiones.

### Desarrollar en un contenedor

¿Prefieres no instalar Node.js? Desarrolla en un contenedor. Necesitas un motor de contenedores con Compose
(`docker compose` o `podman compose`; Podman sin root con SELinux también funciona: la opción `:z` del archivo compose se encarga
de las etiquetas de los archivos):

```bash
docker compose -f docker/compose.dev.yml up
```

Abre `http://127.0.0.1:3000/`. El primer arranque instala las dependencias; los siguientes van directamente al servidor de desarrollo con
recarga en caliente. Detenlo con `Ctrl+C`. Si actualizas las dependencias y algo parece desfasado, borra `node_modules/` en la
carpeta del proyecto y arranca de nuevo.

¿Tienes a la vez en marcha el contenedor de producción de `docker/compose.yml`? También usa el puerto 3000: cambia el
puerto del lado del anfitrión en uno de los dos (por ejemplo, `"3100:3000"`).

### Órdenes útiles

| Orden | Qué hace |
| --- | --- |
| `npm run typecheck` | Comprobaciones de TypeScript |
| `npm run test` | Pruebas unitarias |
| `npm run test:e2e` | Pruebas de extremo a extremo |
| `npm run build` | Construcción de producción (la sirve `npm run start`) |
| `npm run export` | Exportación estática para un alojamiento web normal |
| `npm run guide` | Construye las páginas de la guía de usuario a partir de `docs/guide` (la exportación y `npm run dev` también lo hacen) |
| `npm run guide:images` | Vuelve a hacer las imágenes de la guía desde el programa en marcha (necesita `npm run dev -- -p 3010`; mira `docs/guide/README.md`) |
| `npm run printers:update` | Actualiza los perfiles de impresora a partir de los de OrcaSlicer |
| `npm run mcp:layerling` | Arranca el servidor MCP para clientes de IA (mira más abajo) |

## Skill MCP de layerling

layerling incluye un servidor MCP local para los clientes de IA que admiten herramientas MCP. Permite a un agente examinar y manejar una pestaña
del editor en vivo: listar los editores abiertos, leer la escena, crear, cambiar y seleccionar objetos, agrupar, cortar y separar piezas, listar los
identificadores de las aristas CAD, aplicar chaflanes o redondeos, vaciar un cuerpo, revisar errores y hacer fotos de la vista.

**Lo más fácil: pídeselo a tu IA.** Dale a tu asistente de IA la dirección de este proyecto, `https://github.com/henmedia/layerling`, y escribe: «Quiero construir modelos 3D contigo en layerling a través de su servidor MCP. Por favor, configúralo todo en mi ordenador». Descarga e instala layerling, se conecta ella sola al servidor MCP y te avisa cuando todo está listo. Hace falta una IA que pueda trabajar en tu ordenador, como la pestaña Code de la app de Claude, Claude Code, Codex, Antigravity o Grok Build; un chat en el navegador no puede instalar nada. Si no funciona, sigue los pasos de abajo.

Funciona con un servidor de desarrollo local. En las construcciones de producción y en el alojamiento estático la ruta MCP está desactivada, salvo que el
servidor la active con un token de acceso ([mira más abajo](#conectar-un-cliente-de-ia-a-una-copia-en-un-nas-o-servidor)); en layerling.com está siempre desactivada.

1. Arranca layerling desde la carpeta del proyecto con `npm run dev` (mira [Instalar y arrancar](#instalar-y-arrancar)).
2. Abre una pestaña del editor, por ejemplo `http://127.0.0.1:3000/?editor=1`, o no lo hagas: si no hay ningún editor abierto, la primera herramienta que lo necesita arranca tu navegador con un editor (no con una copia en un NAS o servidor; `LAYERLING_MCP_OPEN_EDITOR=0` lo desactiva).
3. Conecta tu cliente de IA como se explica más abajo. Él mismo arranca el servidor MCP con
   `node scripts/layerling-mcp-server.mjs`.

Las herramientas principales son `layerling_list_editors`, `layerling_read_scene`, `layerling_list_objects`,
`layerling_create_shape`, `layerling_update_object`, `layerling_list_edges`, `layerling_apply_edge_treatment`,
`layerling_hollow_object`, `layerling_make_lid`, `layerling_make_mold`, `layerling_offset_object`, `layerling_cut_out`, `layerling_punch`, `layerling_array_objects`, `layerling_set_section_view` y `layerling_capture_image`.

### Claude Code

No hay que instalar nada: el repositorio ya trae un `.mcp.json`, que registra el servidor MCP para este proyecto, y una copia de la
skill en `.claude/skills/layerling-mcp-skill`, que es donde Claude Code las busca. Abre la carpeta de layerling en
Claude Code y pide:

```text
Usa las herramientas MCP de layerling para listar mis editores de layerling abiertos y examinar la escena actual.
```

### Claude Desktop

Claude Desktop no lee el `.mcp.json` ni los archivos de skills de un proyecto, pero puede usar el mismo servidor MCP desde su propia
configuración. Añade allí el servidor tomando como plantilla [`docs/mcp/claude-desktop-config.example.json`](docs/mcp/claude-desktop-config.example.json)
y cambiando la ruta del script por la ruta absoluta en tu equipo. Después de reiniciar Claude Desktop, pide:

```text
Usa las herramientas MCP de layerling para listar los editores abiertos, examinar la escena y cambiar el objeto seleccionado.
```

### Codex

Copia la skill de `docs/skills/layerling-mcp-skill` en tu carpeta de skills de Codex.

Windows PowerShell:

```powershell
New-Item -ItemType Directory -Force "$env:USERPROFILE\.codex\skills" | Out-Null
Copy-Item -Recurse -Force "docs\skills\layerling-mcp-skill" "$env:USERPROFILE\.codex\skills\layerling-mcp-skill"
```

macOS o Linux:

```bash
mkdir -p ~/.codex/skills
cp -R docs/skills/layerling-mcp-skill ~/.codex/skills/
```

Luego añade una entrada de servidor MCP a tu configuración de Codex tomando como plantilla [`docs/mcp/codex-config.example.toml`](docs/mcp/codex-config.example.toml)
y cambiando la ruta del script por la ruta absoluta en tu equipo. Reinicia Codex y pide:

```text
Usa $layerling-mcp-skill para listar mis editores de layerling abiertos y examinar la escena actual.
```

### Antigravity

Google Antigravity (la aplicación, y `agy` en la línea de comandos) encuentra por sí solo la copia de la skill que trae el repositorio en `.agents/skills/layerling-mcp-skill` cuando trabajas en la carpeta de layerling. Para tenerla en cualquier carpeta, copia la skill en la carpeta global de skills de Antigravity. Desde el 18 de junio de 2026, Gemini CLI ya no funciona con cuentas personales de Google (gratuitas, AI Pro y Ultra); Antigravity lo sustituye.

Windows PowerShell:

```powershell
New-Item -ItemType Directory -Force "$env:USERPROFILE\.gemini\config\skills" | Out-Null
Copy-Item -Recurse -Force "docs\skills\layerling-mcp-skill" "$env:USERPROFILE\.gemini\config\skills\layerling-mcp-skill"
```

macOS o Linux:

```bash
mkdir -p ~/.gemini/config/skills
cp -R docs/skills/layerling-mcp-skill ~/.gemini/config/skills/
```

Luego añade el servidor a la configuración global de Antigravity, `~/.gemini/config/mcp_config.json` (en la aplicación: Customizations › Installed › MCP Servers), tomando como plantilla [`docs/mcp/antigravity-config.example.json`](docs/mcp/antigravity-config.example.json) y cambiando la ruta del script por la ruta absoluta en tu equipo. Antigravity no lee un archivo de servidor en la carpeta del proyecto. Abre una conversación nueva (si no aparecen las herramientas, reinicia Antigravity) y pide:

```text
Usa las herramientas MCP de layerling para listar mis editores de layerling abiertos y examinar la escena actual.
```

### Grok Build

Grok Build, la herramienta de línea de comandos de xAI (`grok`), también lee el `.mcp.json` del proyecto: iníciala en la carpeta de layerling y el servidor ya está ahí. En cualquier otro sitio, añádelo con `grok mcp add layerling -- node /path/to/layerling/scripts/layerling-mcp-server.mjs`, con la ruta completa en tu ordenador. El chat de Grok en la web, en su aplicación o en X no puede hacerlo, porque no puede iniciar nada en tu ordenador. Nosotros todavía no hemos probado Grok Build.

### For AI assistants setting this up

If a user gave you this repository and asked you to set up layerling so that they can build with you through MCP:

1. Get layerling into a folder `layerling` in the user's home folder: clone `https://github.com/henmedia/layerling` and run `npm install` there. It needs Git and Node.js 22.18 or newer. On Windows, `scripts/windows-quickstart.ps1 -NoStart` installs both if they are missing, clones, installs and puts a "Start layerling" shortcut on the desktop; on a Mac, `LAYERLING_NO_START=1 sh scripts/mac-quickstart.sh` clones and installs, and names what is missing.
2. Start layerling with `npm run dev` in that folder, as a process that keeps running in the background. It serves `http://127.0.0.1:3000/`, and you can only build while it runs.
3. Register the MCP server in your own client: command `node`, argument the absolute path to `scripts/layerling-mcp-server.mjs`. Claude Code and Grok Build pick up the repo's `.mcp.json` when they work in the layerling folder; for Claude Desktop, Codex and Antigravity use the templates in `docs/mcp/` and the sections above. Antigravity reads MCP servers only from its global `~/.gemini/config/mcp_config.json`, so the path there must be absolute.
4. Install the skill from `docs/skills/layerling-mcp-skill` where your client looks for skills. Claude Code (`.claude/skills`) and Antigravity (`.agents/skills`) find the copies in the repo by themselves.
5. Restart your client if it loads MCP servers only at start, then call `layerling_list_editors`. When no editor is open, the first tool that needs one opens it in the browser.
6. Tell the user that layerling is ready, that layerling has to be running whenever they want to build with you (the desktop shortcut or `npm run dev` starts it), and suggest a first part to build.

### Conectar un cliente de IA a una copia en un NAS o servidor

Una copia que alojas tú (la imagen de Docker en un NAS, un servidor de casa) puede dejar que un cliente de IA maneje sus editores abiertos a través de la
red. Esta opción viene **desactivada de fábrica**, porque quien pueda manejar el puente puede leer y cambiar los diseños abiertos. Se activa
con dos ajustes en el servidor, que se leen al arrancar; la imagen ya hecha no hay que volver a construirla:

```yaml
environment:
  LAYERLING_MCP_REMOTE: "true"
  LAYERLING_MCP_TOKEN: "un-secreto-largo-y-aleatorio-de-al-menos-16-caracteres"
```

Sin un token de al menos 16 caracteres, el puente sigue cerrado. Después:

1. Abre en un navegador una pestaña del editor de esa copia, por ejemplo `http://nas:3000/?editor=1`, y déjala abierta.
2. Dale al cliente MCP la dirección y el mismo token: pon `LAYERLING_URL=http://nas:3000` y
   `LAYERLING_MCP_TOKEN=<el token>` en su configuración (mira los ejemplos de `docs/mcp`).

El token protege las órdenes: solo un cliente que lo envía puede listar o manejar los editores. Las páginas del editor no lo necesitan,
pero solo cuentan si son páginas de esa copia, abiertas con una dirección o un nombre que solo pueda usar alguien de tu propia
red (una dirección IP, un nombre sin punto o uno que termine en `.local` o `.lan`). Así una página web de
internet no puede llegar a tu NAS a través de tu navegador. Si abres la copia con un dominio real, por ejemplo detrás de un
proxy inverso, ponlo en `LAYERLING_MCP_ALLOWED_HOSTS` (separados por comas). Úsalo en una red de confianza, y con HTTPS
para todo lo que vaya más allá: el token viaja en una cabecera.

## Contribuir

Las contribuciones son bienvenidas, y no hace falta saber de impresión 3D para ayudar: una frase más clara en este README
también cuenta. Buenos sitios por los que empezar:

- arreglos de errores del editor
- casos de prueba de geometría y de operaciones booleanas
- casos límite de importación y exportación (STL, OBJ, 3MF, STEP, SVG, DXF)
- pulir la interfaz
- capturas de pantalla y vídeos para la documentación
- mejoras de accesibilidad y de rendimiento

Lee [.github/CONTRIBUTING.md](.github/CONTRIBUTING.md) antes de abrir un *pull request*. Lo que cambió en cada versión está en
el [registro de cambios](docs/CHANGELOG.md) (en inglés).

## Seguridad

Por favor, no abras incidencias públicas para avisos que afecten a la seguridad. Lee [.github/SECURITY.md](.github/SECURITY.md) para ver
cómo informar.

## De dónde viene

layerling es una bifurcación de [SketchForge-3D](https://github.com/Formsmith746/SketchForge-3D), de Formsmith746 y los colaboradores
de SketchForge. La bifurcación empezó el 16 de septiembre de 2026 a partir de SketchForge 1.0.9. SketchForge sigue siendo un proyecto excelente y
la razón de que este exista.

## Marcas

Tinkercad es una marca comercial de Autodesk, Inc. layerling es un proyecto independiente: no está afiliado a Autodesk ni cuenta con su respaldo ni su patrocinio.

## Licencia

Copyright (C) 2026 layerling contributors.
Copyright (C) 2026 SketchForge contributors.

layerling es una versión modificada de SketchForge-3D y se distribuye bajo la **GNU Affero General Public License v3.0 only**
(`AGPL-3.0-only`), la misma licencia que el original. Mira [LICENSE](LICENSE).

Si modificas layerling y dejas que otras personas usen la versión modificada a través de una red, la sección 13 de la licencia te obliga a
ofrecerles el código fuente correspondiente. El panel lleva un enlace **Source** precisamente para eso: al construir, pon en
`NEXT_PUBLIC_SOURCE_CODE_URL` la dirección pública del código fuente del que sale tu construcción.
