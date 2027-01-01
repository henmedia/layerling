---
title: Texto y letras en arco
summary: Letras en relieve o grabadas, con ocho tipos de letra o uno tuyo y, si quieres, siguiendo tu propia curva o un arco de circunferencia, como en una moneda, una tapa o un anillo.
---

## Añadir texto

Elige {{ui:shape.text}} en la biblioteca de formas y colócalo. En el campo {{ui:prop.text}} de la derecha, escribe lo que debe poner. Debajo tienes los ajustes:

- **{{ui:prop.font}}:** Hay ocho tipos de letra: Multilanguage, Sans, Serif, Script, Monospace, Rounded, Stencil (letras hechas de líneas rectas) y Japanese (Zen Maru Gothic). El texto nuevo empieza en Sans. Las letras con tilde o diéresis, como ä, ö, ü o é, y el signo € están en todos los tipos de letra, igual que los kana, los kanji habituales y muchos de los poco frecuentes que aparecen en nombres, como 澤, 槇 y 檜: un nombre japonés funciona con cualquier tipo de letra y en una placa con nombre. Las letras japonesas se descargan la primera vez que un texto las necesita (los kanji poco frecuentes, en un segundo archivo y solo cuando un texto lleva alguno), así que ese texto muestra signos de interrogación durante un momento. Después se quedan en el ordenador, de modo que a partir de entonces el japonés también funciona sin conexión. También funciona el chino: los caracteres simplificados y tradicionales, como 说明书 y 說明書, vienen de Resource Han Rounded, en otros archivos que se descargan del mismo modo, solo los que necesita un texto. Además puedes añadir tus propias fuentes: lo explica [Tus propias fuentes](#tus-fuentes), más abajo. Para que cada texto nuevo empiece con otra fuente, también una propia, elíjala en un texto y haga clic en {{ui:inspector.saveDefaults}}.
Si la fuente elegida no tiene un carácter y dibuja un signo de interrogación en su lugar, un aviso debajo de {{ui:prop.font}} indica los caracteres que faltan.
- **{{ui:nameTag.letterSize}}:** El tamaño de las letras sobre la placa, en X e Y, vistas desde arriba; se mide desde la base hasta la parte superior de una mayúscula. También aparece junto al texto seleccionado: haga clic en él para escribir otro. El deslizador llega hasta 60 mm; para letras más grandes, de hasta 400 mm, puede escribir el valor.
- **{{ui:prop.height}}:** El grosor de las letras, en Z: cuánto sobresalen de la superficie.
- **{{ui:prop.bevel}}:** Redondea las aristas de las letras para que se vean más suaves. Con {{ui:prop.segments}} decides en cuántos pasos.
- **{{ui:nameTag.letterEdge}}:** redondea o achaflana la arista superior de las letras, como en una placa con nombre: {{ui:nameTag.edge.none}}, {{ui:nameTag.edge.round}} o {{ui:nameTag.edge.chamfer}}, con el {{ui:nameTag.letterEdgeSize}} (0,4 mm para empezar, como mucho la altura del texto y hasta 5 mm). Llega más lejos que el {{ui:prop.bevel}}, pero solo hasta donde lo permite la anchura de los trazos: donde un trazo es más fino que el doble de ese tamaño, la arista termina en una cara superior más estrecha. La parte de abajo queda plana, así que después se pueden pegar letras sueltas. En un archivo STEP, una arista así se compone de pequeñas caras planas. Mientras haya una arista elegida, sustituye al {{ui:prop.bevel}}.
- **{{ui:prop.textEdgeSide}}:** aparece en cuanto se elige una arista: {{ui:prop.textEdgeSide.top}} (por defecto, con la parte de abajo plana como arriba), {{ui:prop.textEdgeSide.bottom}} o {{ui:prop.textEdgeSide.both}}. Abajo sirve para un texto que usas como orificio para recortar letras hundidas en otro cuerpo: un {{ui:nameTag.edge.chamfer}} tan grande como la profundidad del corte da a cada letra una ranura en V que se imprime sin puentes, incluso en una pared lateral. Donde un trazo es más fino que el doble del tamaño, su corte simplemente queda menos profundo, como con una fresa en V; en un texto sólido apoyado en la cama ese trazo empezaría en el aire, y el campo lo avisa. Con {{ui:prop.textEdgeSide.both}}, cada arista mide como mucho la mitad de la altura del texto (aún hasta 5 mm). Un redondeo abajo queda en voladizo junto a la cama, así que ahí un {{ui:nameTag.edge.chamfer}} se imprime más limpio. Las capas de una placa con nombre mantienen su arista arriba.
- **Longitud:** Un texto admite hasta 250 caracteres. Las letras conservan su tamaño y la línea se alarga lo que haga falta; para acortarla, haz las letras más pequeñas. {{ui:nameTag.letterEdge}} funciona en textos de hasta 40 caracteres, porque en uno más largo tardaría minutos en calcularse.
- **Tamaño:** La longitud y la anchura de la línea de texto se ajustan como en cualquier forma. Arrastra los tiradores o escribe las medidas.
- **{{ui:prop.textSpacing}}:** El espacio entre letras que se suma al que ya trae la fuente, en porcentaje del tamaño de letra: 0 lo deja como lo hizo la fuente; por encima, las letras quedan más separadas, y por debajo (hasta -50), más juntas, algo que una fuente propia necesita a menudo. Las letras conservan su tamaño y el recuadro se adapta a la línea, tanto en texto recto como curvado. El espaciado no se aplica al árabe ni al hebreo, cuyas letras van unidas.
- **{{ui:prop.textStretch}}:** Al principio está desactivado: las letras conservan sus proporciones y se colocan en el centro del marco, así que un marco estirado más ancho o más profundo de lo que necesita la palabra sigue siendo más grande que las letras. Si lo activas, las letras se estiran hasta llenar todo el marco en las dos direcciones: una mayúscula puede quedar más baja o más estrecha, como en Tinkercad. Es para texto recto; el texto curvado tiene su propio tamaño de letra.
- **{{ui:prop.textKerning}}:** Acerca las parejas de letras que dejan demasiado espacio entre sí, como AY, AV, LT o To, midiendo las formas de las propias letras, en cualquier fuente, también en las tuyas. Los textos nuevos lo tienen activado; los textos creados antes lo tienen desactivado, para que nada se mueva en un diseño guardado. Las letras conservan su tamaño y el cuadro se ajusta. Funciona en texto recto y curvo, no en texto vertical, árabe, hebreo, japonés, chino ni coreano.
- **{{ui:prop.textVertical}}:** Apila las letras de arriba abajo, cada una en el centro de una misma línea vertical, para un cartel en el marco de una puerta o un nombre a lo largo de un bolígrafo. El cuadro se pone de pie y las letras conservan su tamaño; {{ui:prop.textSpacing}} fija el espacio entre ellas. En un texto curvado, las letras forman una columna por el lado izquierdo del círculo, cada una de pie; {{ui:prop.textInwardColumn}} pone la columna en el lado derecho.

![Los ajustes de un texto: el propio texto, la tipografía, el tamaño y la altura de las letras, y más campos debajo.](shot:text-settings)

Al principio, un texto es un solo cuerpo. Si quieres trabajar con las letras por separado, haz clic en {{ui:inspector.separateParts}}. Entonces cada letra pasa a ser una forma independiente.

**Letras sueltas en una línea:** {{ui:nameTag.letterSize}} es la altura de una mayúscula, mientras que las medidas en el plano de trabajo son las del marco que rodea las letras. Con el mismo tamaño de letra, una «a» tiene por eso un marco más bajo que una «b» o una «g». Si quieres que combinen letras que son textos independientes, selecciónalas todas y ajusta {{ui:nameTag.letterSize}} en el panel de la derecha, en lugar de dar a sus marcos la misma medida. {{ui:inspector.alignBaseline}}, en el mismo panel, pone después los textos seleccionados en una misma línea de escritura, con la cola de la «g» por debajo. Un texto bloqueado se queda donde está; si no lo hay, el primero seleccionado. Hazlo fila por fila.

**Varias líneas:** Un texto tiene una línea. Para un cartel o una placa con varias líneas, abre la tarjeta {{ui:textBlock.title}} debajo de los ajustes: escribe las líneas en {{ui:textBlock.lines}}, elige {{ui:textBlock.align}} ({{ui:textBlock.align.left}}, {{ui:textBlock.align.center}} o {{ui:textBlock.align.right}}), {{ui:textBlock.gap}} y {{ui:textBlock.step}}: con 80 % cada línea es una quinta parte más pequeña que la de arriba. El botón convierte cada línea en un texto propio debajo de la anterior, con la fuente, la altura y el relleno de este texto; la primera ocupa el lugar de este texto. Después cada línea puede tener su propio tamaño, fuente o color. Más rápido: [[Alt]]+[[Intro]] en el campo {{ui:prop.text}} abre la tarjeta, con una línea nueva donde está el cursor. Una sola línea en la tarjeta cambia el propio texto, con {{ui:textBlock.changeText}}.

Las aristas del texto también se pueden achaflanar o redondear, tanto si es recto como si es curvado: consulta [Romper aristas y vaciar cuerpos](chapter:edges-and-hollowing). Usa medidas pequeñas, de 0,2 a 0,5 mm, porque los trazos de las letras son estrechos.

## Tus fuentes

La lista de {{ui:prop.font}} dibuja cada fuente con sus propias letras y con las palabras de tu texto, así que ves cómo quedarán antes de elegir. En la ventana de abajo, las fuentes muestran su nombre con sus propias letras. En la lista funcionan las flechas e [[Intro]], y una letra salta a la siguiente fuente que empieza por ella.

Además de las ocho fuentes incluidas, puedes usar cualquier fuente propia: un archivo de fuente de tu ordenador o, en Chrome y Edge, una fuente instalada en tu ordenador. Elige {{ui:font.manage}} al final de la lista {{ui:prop.font}}. Se abre la ventana {{ui:font.title}}.

- **{{ui:font.addFile}}** admite un archivo TrueType (`.ttf`), OpenType (`.otf`) o WOFF (`.woff`). También puedes arrastrar el archivo a la ventana sin más.
- **En Windows**, las fuentes instaladas están en la carpeta Fuentes (`C:\Windows\Fonts`), que el cuadro de diálogo de archivos del navegador oculta. Ábrela en el Explorador y arrastra la fuente desde allí a la ventana {{ui:font.title}}. Las fuentes instaladas solo para tu usuario están en `%LOCALAPPDATA%\Microsoft\Windows\Fonts`, una carpeta que el cuadro de diálogo sí muestra. En un Mac, las fuentes están en `/Library/Fonts` y `~/Library/Fonts`.
- **{{ui:font.fromSystem}}** muestra las fuentes instaladas en tu ordenador. La primera vez, el navegador pregunta si layerling puede leerlas. Con el campo de búsqueda encuentras una fuente enseguida, y un clic la elige.

Si hay un texto seleccionado, recibe la nueva fuente al instante. Si no, la fuente aparece en {{ui:prop.font}}, en el grupo {{ui:font.customGroup}}, y {{ui:font.use}}, en la ventana, la aplica a los textos seleccionados. Las fuentes propias se comportan como las incluidas: el texto en arco, los chaflanes y redondeos de las aristas y la exportación a STEP funcionan igual. Las letras que le faltan a una fuente se toman de Sans.

### Árabe y hebreo

El árabe, el persa, el urdu y el hebreo se escriben de derecha a izquierda: la primera letra queda a la derecha y, en un texto mixto como «Nombre عربي», solo la palabra árabe va al revés; las cifras se quedan como siempre. Las letras árabes se unen a sus vecinas como pide la escritura, y lam-alif se convierte en una ligadura. Para ello hace falta una fuente que tenga esas letras; las incluidas no las tienen. Añade una propia, como Arial, Tahoma o Segoe UI en Windows, o una gratuita como Noto Naskh Arabic, Noto Sans Arabic o Amiri. Los signos vocálicos se colocan sobre la letra a la que pertenecen. El texto en arco, el contorno, la silueta, las capas y las placas con nombre funcionan con estas escrituras igual que con cualquier otro texto.

### Qué funciona en cada navegador

| Navegador | Elegir un archivo de fuente | Fuente del ordenador |
| --- | --- | --- |
| Chrome y Edge en un ordenador, también la aplicación de layerling instalada | sí | sí, después de que el navegador pregunte |
| Firefox | sí | no |
| Safari en un Mac | sí | no |
| Tableta y móvil | sí, desde los archivos del dispositivo | no |

Las páginas web no pueden leer sin más las fuentes instaladas. Solo Chrome y Edge tienen un permiso para ello, y solo en páginas seguras, por `https`, como en layerling.com. Cuando layerling funciona por `http`, por ejemplo en tu propio servidor o como instalación de Docker en la red de tu casa, no aparece {{ui:font.fromSystem}}; en ese caso, arrastra la fuente desde el Explorador. En los demás navegadores eliges el archivo de fuente en la carpeta de fuentes, con el mismo resultado. Si rechazaste la pregunta en Chrome o Edge, vuelve a dar el permiso en la configuración del sitio, en el candado que hay a la izquierda de la dirección.

layerling no puede leer archivos WOFF2 (casi siempre hay una versión TTF u OTF), colecciones de fuentes (`.ttc`, varias fuentes en un mismo archivo) ni fuentes de emojis en color. De las fuentes muy grandes, layerling toma 8000 caracteres, primero los habituales del idioma para el que se hizo la fuente: los de GB2312 de una fuente de chino simplificado, los de Big5 de una de chino tradicional, los kanji de una japonesa. Una fuente hecha para los dos tipos de chino se guía por el idioma del navegador. Una fuente variable se lee con su ajuste predeterminado, normalmente el peso normal.

Algunas fuentes, sobre todo las caligráficas y las variables, dibujan una letra con trazos que se superponen. layerling los fusiona en un único contorno limpio al leer la fuente, para que el cuerpo se pueda imprimir. Esas letras quedan formadas por tramos rectos muy cortos en lugar de curvas, pero no se nota.

### Dónde se guardan las fuentes

Una fuente propia se queda **en este navegador de este ordenador**. Otro navegador u otro ordenador no la conocen hasta que la añadas también allí. Si borras los datos de sitios del navegador, se borran también las fuentes. En la ventana {{ui:font.title}}, la papelera quita una fuente del navegador. Tus diseños no pierden nada por ello, como explica el apartado siguiente.

### Compartir diseños con una fuente propia

Un diseño **no guarda el archivo de la fuente**, sino solo los contornos de la A a la Z y de la a a la z, con los que se miden el tamaño y el espaciado de sus letras, y los de los demás caracteres que usan sus textos, incluidos los de pasos anteriores del historial. Si un texto dice «Año 2», viajan con él las letras latinas, la ñ y el 2. Esto vale para todas las formas de guardar un diseño: en el navegador, en tu propio servidor, como archivo `.lyl` y en {{ui:myShapes.title}}.

Por tanto:

- **El diseño se abre bien en cualquier parte**, también en un ordenador que no tenga la fuente. Los textos se ven igual y se pueden mover, girar, escalar y redondear.
- **Las letras nuevas necesitan la fuente.** Si alguien que no tiene la fuente escribe una letra que el diseño no traía, layerling la dibuja con Sans. En {{ui:prop.font}}, la fuente aparece entonces marcada como {{ui:font.fromDesign}}. Al añadir el archivo de la fuente vuelven todas las letras.
- **Las exportaciones solo contienen geometría.** STL, 3MF, OBJ, STEP y SVG contienen cuerpos y contornos, no la fuente.
- **Las versiones antiguas de layerling** todavía no admiten fuentes propias y dibujan esos textos en Multilanguage.

**Licencias:** Las fuentes están protegidas por derechos de autor, y su licencia dice qué puedes hacer con ellas. Los contornos de letras incrustados son lo mismo que los archivos PDF se llevan de una fuente, y la mayoría de las licencias lo permiten. Un diseño siempre lleva consigo de la A a la Z y de la a a la z, mientras que un PDF suele conservar solo las letras usadas. Sin embargo, algunas fuentes comerciales prohíben distribuir incluso letras sueltas. Antes de compartir o publicar un diseño con una fuente propia, comprueba la licencia de la fuente. Las fuentes libres, como las de Google Fonts (casi siempre con la SIL Open Font License), se pueden compartir sin problema. Para una pieza impresa o un STL exportado da igual: ya no contienen ninguna fuente, solo geometría.

## En relieve o grabado

- **En relieve:** Coloca el texto sobre la superficie y agrúpalo con el cuerpo. Sobresale como un relieve.
- **Grabado:** Cambia el texto a {{ui:inspector.hole}}, haz que se meta un poco en la superficie y agrúpalo con el cuerpo. Las letras quedan grabadas.

Para rotular una cara lateral, coloca antes el plano de trabajo sobre esa cara: consulta [Vista y plano de trabajo](chapter:view-and-workplane).

## Plantillas: puentes para el centro de las letras

Recortadas a través de una placa, letras como O, A y B pierden su centro: queda suelto dentro de la letra y se cae. {{ui:stencilBridges.title}} lo sujeta a la placa con pequeños puentes, como en una plantilla.

![Una plantilla: pequeños puentes sujetan el centro de B, O y A.](shot:stencil)

1. Cambia el texto a {{ui:inspector.hole}}, haz que atraviese la placa y selecciona ambos, agrupados o no.
2. Haz clic en {{ui:stencilBridges.title}} en el grupo {{ui:editor.section.splitShape}} de la cinta, haz clic derecho en la selección o búscalo con [[Ctrl]]+[[K]]. Los puentes aparecen en naranja donde irán.
3. Ajusta {{ui:stencilBridges.width}} y {{ui:stencilBridges.count}}. {{ui:stencilBridges.height}} empieza en el grosor de la placa; los puentes más bajos quedan a ras de la cara inferior, en medio o a ras de la cara superior, según {{ui:stencilBridges.position}}. En una plantilla para pintura en spray, los puentes arriba dejan pasar la pintura por debajo.
4. {{ui:stencilBridges.apply}} agrupa los puentes con la placa.

Cada puente es una caja normal: abre el grupo para mover uno, borrar uno o añadir uno propio. Si cambias el texto más tarde, selecciona el grupo y haz clic de nuevo en {{ui:stencilBridges.title}}; los puentes nuevos sustituyen a los antiguos. Un texto solo grabado, que no atraviesa, no recibe puentes, porque ahí no se cae nada. Para un láser o un plóter, la exportación DXF y SVG añade los mismos puentes, consulta [Archivos: guardar y compartir](chapter:files-and-saving).

## Contorno, silueta y más ancho

Un texto no tiene por qué construirse con letras rellenas. {{ui:prop.textFill}}, en las propiedades, ofrece las mismas opciones que Tinkercad:

- **{{ui:prop.textFill.filled}}:** las letras tal cual.
- **{{ui:prop.textFill.outline}}:** una línea que sigue el contorno de las letras, mitad por dentro y mitad por fuera.
- **{{ui:prop.textFill.outer}}:** una línea que rodea las letras por fuera.
- **{{ui:prop.textFill.inner}}:** una línea por el interior de las letras.
- **{{ui:prop.sketchFill.grow}}:** las letras rellenas, más gruesas por todo el contorno en la anchura de la línea; las letras que se tocan se unen en una sola pieza.
- **{{ui:prop.sketchFill.shrink}}:** las letras rellenas, más finas por todo el contorno en la anchura de la línea, por ejemplo como holgura para una incrustación.

Con cualquier opción que no sea {{ui:prop.textFill.filled}}, aparecen dos ajustes justo debajo de la lista: {{ui:prop.sketchLineWidth}} fija el grosor de la línea, o cuánto se ensanchan o estrechan las letras, y {{ui:sketch.strokeJoin}}, cómo dobla las esquinas ({{ui:sketch.strokeJoin.round}}, {{ui:sketch.strokeJoin.bevel}} o {{ui:sketch.strokeJoin.miter}}). Debajo, {{ui:prop.sketchSilhouette}} deja fuera los huecos de la O, la A o la e.

Con una línea exterior, una línea centrada o {{ui:prop.sketchFill.grow}}, el recuadro del texto crece, pero las letras conservan su tamaño. Si {{ui:prop.sketchFill.shrink}} no deja nada de las letras, aparece un aviso debajo de {{ui:prop.textFill}}; un texto vacío no corta nada y se omite al exportar. {{ui:prop.bevel}} y {{ui:prop.segments}} solo existen para las letras rellenas.

## Capas y placas con nombre

Una placa con nombre para impresión multicolor es un texto en capas: arriba, las letras; debajo, el mismo texto un poco más ancho en un segundo color, y abajo del todo, una placa sin huecos en un tercero. layerling la hace con un clic:

- **Una placa con nombre nueva:** Elige {{ui:shape.nameTag}} en la biblioteca de formas y colócala. Pone «Nombre» en letras blancas sobre un borde rojo y una placa oscura.
- **A partir de un texto:** Selecciona el texto y haz clic en {{ui:nameTag.makeLayers}}, en la parte de arriba de sus ajustes.

Todos los ajustes de la placa están en la tarjeta {{ui:nameTag.title}}, en la parte de arriba de los ajustes:

- **{{ui:prop.text}}** y **{{ui:prop.font}}**, también con fuentes propias. La placa crece con las palabras.
- **{{ui:nameTag.letterSize}}:** la altura de las mayúsculas, en mm. Todas las capas la siguen y se mantienen alineadas. El deslizador llega hasta 60 mm; para letras más grandes, de hasta 400 mm, puede escribir el valor.
- **{{ui:iconTag.iconWidth}}:** el ancho de la placa terminada en su punto más ancho, sin la pestaña del llavero, en mm. Las letras se hacen más grandes o más pequeñas para ajustarse; el ancho extra de una capa no cambia las letras. El texto curvo, estirado o escrito de arriba abajo no tiene este campo. Una línea más abajo en la tarjeta muestra {{ui:iconTag.finishedSize}}, con la pestaña.
- **{{ui:nameTag.logo}}:** un logotipo de empresa o club junto a las letras, por ejemplo para una insignia. Pulsa {{ui:nameTag.logoAdd}} y elige un archivo SVG, PNG o JPG; una imagen se vectoriza como en la placa con icono. {{ui:nameTag.logoPlace}} lo coloca {{ui:nameTag.logoPlace.left}}, {{ui:nameTag.logoPlace.right}} o {{ui:nameTag.logoPlace.top}} de las letras, y {{ui:nameTag.logoSize}} fija su lado más largo en mm. El logotipo se imprime en un solo color, tiene su propia fila bajo las letras en {{ui:nameTag.layers}} y la misma altura que ellas; las capas de debajo rodean letras y logotipo juntos, y el ancho final cuenta el logotipo. Solo texto recto, no vertical ni curvo.
- **{{ui:prop.textVertical}}:** pone la placa de pie con las letras una debajo de otra, con todas las capas.
- **{{ui:nameTag.twoLines}}:** parte el nombre en el primer espacio y coloca las palabras una bajo otra, cada línea centrada. Las letras mantienen su tamaño; un nombre de una palabra queda en una línea. No sirve para texto vertical ni curvo.
- **{{ui:nameTag.plate}}:** convierte cada capa bajo las letras en un rectángulo alrededor de todo el texto y del logotipo, en lugar de seguir el contorno de las letras. El ancho adicional de una capa fija el margen y redondea las esquinas. Solo texto recto.
- **{{ui:nameTag.cable}}:** un canal en la parte de abajo para encajar la placa en un cable (USB, de red) y que se quede como etiqueta de cable (Discussion #2887). {{ui:nameTag.cableDiameter}} es el del cable, medido con un calibre; se le suma la holgura de la impresora. {{ui:nameTag.cableGrip}} es cuánto más estrecha que el cable es la abertura de abajo: más sujeta mejor, pero cuesta más encajarla. El canal recorre toda la longitud bajo el centro de las letras, con una punta de 45° arriba, así que la placa se imprime con las letras arriba sin soportes; la capa de abajo se hace tan gruesa como el canal necesita, y la línea bajo el diámetro dice el grosor y el ancho de la abertura. Solo texto recto y no junto con texto en el reverso.
- **{{ui:nameTag.layers}}:** una fila por capa, de arriba abajo. Cada fila tiene el color (haz clic en el cuadrado de color), cuánto más ancha es la capa que las letras, su altura y {{ui:nameTag.noHoles}}, que rellena los huecos de letras como la O y la A. {{ui:nameTag.corners}} fija cómo rodea una capa más ancha las esquinas de las letras: {{ui:nameTag.corner.round}}, {{ui:nameTag.corner.bevel}} o {{ui:nameTag.corner.miter}}. La fila de arriba son las propias letras. **+** añade una capa abajo y **–** quita la capa de abajo. Una placa tiene de dos a seis capas. El cuadrado de color abre los colores básicos debajo de su fila; {{ui:inspector.custom}} es allí el selector de color del navegador.
- **{{ui:nameTag.keyring}}:** da a la capa inferior una lengüeta recta con el extremo redondeado y un orificio para la anilla de un llavero; la lengüeta crece con el orificio. Un orificio de 3 mm, el predeterminado, da una lengüeta de 6,5 mm de ancho que sobresale 6,75 mm, con el borde del orificio a 2 mm del borde de la capa inferior. Elige el {{ui:nameTag.keyringDiameter}} y el {{ui:nameTag.keyringSide}}: {{ui:nameTag.side.left}}, {{ui:nameTag.side.right}} o {{ui:nameTag.side.top}}. {{ui:nameTag.side.free}} quita el orificio de la placa y pone a su lado una {{ui:nameTag.keyringTab}} propia, del color y la altura de la capa inferior: una forma normal que mueves y giras con sus tiradores hasta donde la placa la necesite. Cuando esté en su sitio, {{ui:nameTag.keyringTabFix}}, en sus propiedades, la convierte en parte de la placa más cercana, justo donde está: el orificio atraviesa todas las capas a las que llega, la lengüeta se une a la capa inferior y las dos se mantienen en esa esquina de las letras aunque cambien las palabras o el tamaño. {{ui:nameTag.side.free}} vuelve a sacar la lengüeta donde estaba, para moverla otra vez. El orificio atraviesa todas las capas que toca, y la lengüeta se desplaza con ellas cuando cambias las palabras, el tamaño de letra o la fuente. {{ui:nameTag.keyringAlong}} mueve la lengüeta hacia arriba o hacia abajo a lo largo de su lado (en el lado de arriba, a izquierda o derecha), hasta donde se saldría del lado; 0 es el centro. Úsalo cuando el centro del lado cae en un hueco, como junto a una J, y lleva la lengüeta a la parte de la letra que sobresale. {{ui:nameTag.keyring2}} añade una segunda pestaña con orificio en otro lado para colgar la placa por ambos extremos; empieza en el lado opuesto y tiene su propio {{ui:nameTag.keyringDiameter}}, {{ui:nameTag.keyringSide}} y {{ui:nameTag.keyringAlong}}. Las dos pestañas también pueden compartir un lado, por ejemplo el superior: elige el mismo {{ui:nameTag.keyringSide}} para el segundo orificio y la primera pestaña pasa al principio del lado y la segunda al final, de modo que la placa cuelga nivelada; los controles {{ui:nameTag.keyringAlong}} se detienen donde las dos pestañas se tocarían.
- **{{ui:nameTag.letterEdge}}:** redondea o achaflana la arista superior de las letras de la capa de arriba, que es como se remata una placa impresa: {{ui:nameTag.edge.none}}, {{ui:nameTag.edge.round}} o {{ui:nameTag.edge.chamfer}}, con el {{ui:nameTag.letterEdgeSize}} (0,4 mm para empezar, como mucho la altura de la capa y hasta 5 mm). Funciona con cualquier fuente, en textos de hasta 40 caracteres. La arista forma parte de la malla de las letras, así que la herramienta de aristas trata ese texto como una malla, lo que con un texto tan fino resulta pesado; mejor elige aquí la arista. En un archivo STEP se compone de pequeñas caras planas.
- **{{ui:nameTag.flush}}:** hunde las letras y el borde en la capa inferior, de modo que todos los colores terminan en una cara plana; imprime la placa boca abajo sobre la cama. La capa inferior es el soporte: su altura es el grosor de toda la placa. {{ui:nameTag.flushDepth}} fija cuánto bajan las capas de encima, todas juntas, 0,8 mm al empezar, suficiente para la mayoría de los PLA; un filamento más translúcido (PETG, algunos blancos) necesita más, así que imprime una prueba. Mientras está activada, las alturas de las capas superiores aparecen atenuadas.
- **{{ui:tagBack.front}} | {{ui:tagBack.back}}:** el selector en la parte superior de la tarjeta. {{ui:tagBack.back}} pone texto en la cara inferior, por ejemplo un teléfono o un correo para un llavero perdido: Intro empieza una línea nueva, las líneas se centran, y {{ui:tagBack.size}}, {{ui:tagBack.depth}} y {{ui:tagBack.fill}} definen su aspecto. Las letras quedan hundidas en la capa inferior, reflejadas para leerse bien al dar la vuelta a la placa de lado; al elegir {{ui:tagBack.back}}, la placa se muestra volteada en su sitio, mientras la cama y la vista se quedan como están. Con {{ui:tagBack.fill}}, una pieza propia de ese color las rellena a ras; en un 3MF es una pieza y un color propios. Una sola línea se queda exactamente en el centro; dos o más líneas que no caben ahí se desplazan hacia arriba o hacia abajo. Si aun así no cabe, las letras se hacen más pequeñas, hasta 2,5 mm, y la tarjeta indica la altura; {{ui:tagBack.size}} es entonces la máxima. Solo lo que no cabe ni con 2,5 mm se corta a 1 mm del borde, y la tarjeta lo avisa. En {{ui:tagBack.font}}, el reverso puede tener su propio tipo de letra; en una placa con nombre usa el de la placa mientras no elijas otro ({{ui:tagBack.fontSame}} es la primera opción). Una letra sencilla en el reverso ayuda cuando una letra manuscrita deja una dirección de correo demasiado ancha. El texto curvo no tiene reverso.

![Una placa con nombre en dos líneas sobre una base rectangular, y al lado los ajustes de la tarjeta Placa con nombre.](shot:name-tag-plate)

![Una placa con nombre vista por detrás: el lado Reverso de la tarjeta con un número de teléfono y una dirección de correo, con el texto hundido en la cara inferior.](shot:name-tag-back)

![Una placa con nombre dada la vuelta: el canal para el cable recorre toda la cara inferior; el interruptor Canal para cable y el diámetro del cable están en la tarjeta de la derecha.](shot:name-tag-cable)

Cada cambio se ve al instante. La placa es un conjunto: se mueve como una sola pieza, y cada capa sigue siendo un cuerpo independiente con su propio color, tal como los necesita un laminador (*slicer*) para una impresión multicolor. Para redondear o biselar las aristas de una capa, haz clic en {{ui:group.editBundle}} y elige la capa: consulta [Romper aristas y vaciar cuerpos](chapter:edges-and-hollowing).

### Muchas placas con nombre a la vez

Escribe los nombres en {{ui:textLayers.names}}, uno por línea, hasta cien. El botón de debajo dice cuántas placas va a crear, por ejemplo «Crear 12 placas con nombre». Todas las placas reciben las mismas capas, el mismo tamaño de letra y el mismo orificio para el llavero, y cada una es un objeto independiente; se colocan en filas debajo de la primera, a 5 mm unas de otras. Un texto normal también tiene la lista de nombres, más abajo en sus ajustes.

## Placas con icono

Una placa con icono es la misma placa, pero con un icono SVG en lugar de letras: un corazón, una nube, el logotipo de un club. Arriba, el icono; debajo, el mismo contorno un poco más ancho en un segundo color, y abajo del todo, una placa sin huecos.

![Una placa con icono: un corazón arriba, un borde más ancho en un segundo color y la placa con orificio para llavero.](shot:icon-tag)

- **Una placa con icono nueva:** Elige {{ui:shape.iconTag}} en la biblioteca de formas. Se abre una ventana pequeña: haz clic en {{ui:iconTag.browse}}, elige un archivo SVG, PNG o JPG, comprueba la imagen, escribe la {{ui:iconTag.width}} de la placa (en su punto más ancho, sin la pestaña del llavero) y haz clic en {{ui:iconTag.ok}}. La placa aparece en el centro de la placa base, con las mismas capas que una placa con nombre nueva.
- **A partir de un cuerpo de boceto:** Un SVG importado, o un boceto que hayas dibujado, tiene {{ui:nameTag.makeLayers}} en la parte de arriba de sus ajustes.

La tarjeta {{ui:iconTag.title}}, en la parte de arriba de los ajustes, contiene:

- **{{ui:iconTag.replace}}:** pone en la placa el icono de otro archivo (SVG, PNG o JPG); las capas y la anchura no cambian.
- **{{ui:iconTag.iconWidth}}:** la anchura de la placa terminada en su punto más ancho, sin la pestaña del llavero, en mm. El icono y las capas por encima de la inferior se ajustan y se mantienen alineados; una capa más ancha hace el icono más pequeño, no la placa más ancha.
- **{{ui:nameTag.layers}}:** las filas, igual que en una placa con nombre: color, cuánto más ancha, {{ui:nameTag.corners}}, altura y {{ui:nameTag.noHoles}}, **+** y **–**, de dos a seis capas. La fila de arriba es el propio icono.
- **{{ui:nameTag.flush}}** y **{{ui:nameTag.flushDepth}}:** como en una placa con nombre: el icono y el borde se hunden en la capa inferior y todos los colores terminan en una cara plana.
- **{{ui:tagBack.front}} | {{ui:tagBack.back}}:** como en una placa con nombre: texto en la cara inferior, por ejemplo un teléfono.
- **{{ui:nameTag.keyring}}:** como en una placa con nombre: un orificio para el llavero que atraviesa todas las capas, con una lengüeta de extremo redondeado en la capa inferior, fuera del icono. {{ui:nameTag.keyringDiameter}} y {{ui:nameTag.keyringSide}} eligen su tamaño y su posición; {{ui:nameTag.side.free}} da una lengüeta propia, como en una placa con nombre. La lengüeta se adapta al contorno del icono, así que, con un icono muy irregular, comprueba por dónde se une a la placa. {{ui:nameTag.keyringAlong}} desplaza la lengüeta a lo largo de su lado, como en la placa con nombre.
- **{{ui:iconTag.count}}:** cuántas placas quieres, de 1 a 100. {{ui:iconTag.fill}} lo calcula a partir de la cama de la impresora elegida en los ajustes: con logotipos pequeños, una cama llena. El botón de debajo las crea, a 5 mm unas de otras, repartidas en el centro de la placa base; la primera es la propia placa.

El SVG necesita contornos cerrados; un dibujo hecho solo de líneas abiertas no puede convertirse en una placa. Un cuerpo de boceto cuyo relleno es una línea la conserva: la superficie de esa línea es el icono.

**Una imagen (PNG o JPG)** se calca para convertirla en un contorno, y la vista previa muestra ese contorno. En {{ui:iconTag.part}} eliges si el icono sale de {{ui:iconTag.part.dark}} o de {{ui:iconTag.part.light}}; al principio es la parte que no es el fondo. Con un fondo transparente hay una tercera opción, {{ui:iconTag.part.whole}}: todo lo que no es transparente, sea del color que sea, como una sola forma maciza sin las líneas interiores. Si la imagen no tiene transparencia, aparece en gris. Los píxeles transparentes nunca forman parte del icono. Un SVG que solo contiene una imagen, como los que guarda Inkscape al importar un mapa de bits, se calca de la misma forma. El contorno sigue los píxeles, así que una imagen pequeña da un borde irregular: funcionan mejor las imágenes de unos cientos de píxeles o más. {{ui:iconTag.replace}} abre la misma ventana con la imagen, así que también ahí eliges la parte; un SVG dibujado pasa a la placa al momento.

## Códigos QR

Un código QR convierte un texto o una dirección web en un patrón que lee la cámara de un móvil: un enlace a tu tienda en un letrero, el nombre de la wifi en un posavasos, un número de teléfono en un llavero.

Elige {{ui:shape.qrCode}} en la biblioteca de formas. Se abre una ventana; el cursor ya está en el campo de texto:

- **{{ui:qrCode.text}}:** lo que dice el código. Intro crea el código y Mayús+Intro empieza una línea nueva. Debajo del campo ves cuánto espacio está ocupado; las vocales con tilde y otros caracteres especiales ocupan dos bytes. Si el texto es demasiado largo, el campo te lo dice.
- **{{ui:qrCode.errorCorrection}}:** L, M, Q o H. Un nivel más alto se sigue leyendo aunque parte del código esté sucia o rayada (L, en torno al 7 %; M, el 15 %; Q, el 25 %; H, el 30 %), pero necesita más módulos para el mismo texto, así que cada módulo queda más pequeño. Al principio está elegido M.
- **{{ui:qrCode.style}}:** {{ui:qrCode.style.code}} crea solo el código, de 4 mm de alto. {{ui:qrCode.style.raised}} lo pone, con 1 mm de alto, sobre una placa blanca de 3 mm de grosor, como un conjunto de dos colores, para que una impresión multicolor imprima el código oscuro y la placa clara. {{ui:qrCode.style.engraved}} graba el código 1 mm de profundidad en la placa.
- **{{ui:qrCode.sizeBy}}:** escribe la {{ui:qrCode.sizeBy.width}} del código entero (40 mm al principio) o el tamaño de un módulo; el otro valor aparece debajo. Los módulos de menos de 0,8 mm reciben un aviso. Es una regla práctica para una boquilla de 0,4 mm, no una garantía: la impresora, el material, los colores y el móvil influyen.
- **{{ui:qrCode.quietZone}}:** los lectores necesitan alrededor del código un margen vacío de cuatro módulos de ancho. En una placa, el margen forma parte de la placa; desactívalo solo si la placa va sobre una superficie clara más grande. El código solo no tiene margen propio: deja libre el espacio a su alrededor.
- **Alturas:** la altura del código o, en una placa, la altura del código o la profundidad del grabado, y el grosor de la placa.

![La ventana Código QR: la dirección escrita, debajo el código ya hecho y el nivel de corrección de errores.](shot:qr-code)

Para un código de Wi-Fi con el que los invitados se conectan a la red al escanearlo, escribe la red en {{ui:qrCode.text}} así: `WIFI:T:WPA;S:name;P:password;;`, con el nombre de la red tras S: y su contraseña tras P:. WPA vale también para WPA2 y WPA3; para una red abierta escribe `T:nopass` y omite la parte P:. Si el nombre o la contraseña contienen `\`, `;`, `,`, `:` o `"`, pon una barra invertida delante de ese carácter.

La vista previa muestra el código tal como se va a construir. {{ui:qrCode.ok}} lo coloca en el centro de la placa base.

El código es un cuerpo como cualquier otro: muévelo, gíralo, escálalo (mantén iguales la anchura y la profundidad, o el código se deforma), agrúpalo, o conviértelo en orificio y agrúpalo con una pieza tuya para grabarlo en ella. Al escalarlo se escala el código entero; cada módulo sigue siendo cuadrado.

La tarjeta {{ui:qrCode.title}}, en la parte de arriba de sus ajustes, contiene el texto. Cámbialo y haz clic en {{ui:qrCode.regenerate}}: el código se vuelve a construir donde está y con la anchura que tiene ahora. La corrección de errores, la zona de silencio y la forma de construirlo se quedan como se eligieron; para otras opciones, crea un código nuevo desde la biblioteca.

Escanea el código con el móvil antes de imprimirlo, y otra vez después. Oscuro sobre claro se lee mejor; un código claro sobre una placa oscura no lo leen todos los móviles.

## Letras luminosas

Con {{ui:shape.lightLetters}} creas las piezas de un letrero luminoso: el nombre de una tienda, ABIERTO para la cafetería, el nombre de un niño sobre su cama. Cada letra se convierte en una carcasa, hueca por dentro y con sitio para una tira LED, y una tapa clara que va delante.

Elige {{ui:shape.lightLetters}} en la biblioteca de formas, escribe tus palabras en {{ui:lightLetters.text}} y escoge una fuente. También valen tus propias fuentes, e Intro empieza una línea nueva. La imagen muestra el letrero encendido: los puntos son los LED, por las aberturas entre las letras pasa el cable, y los trazos demasiado estrechos para tu tira se ponen rojos. Una nota debajo nombra esas letras y dice a partir de qué altura cabe la tira en todas partes.

![La ventana de letras luminosas: la palabra escrita y el letrero encendido en la imagen, con el recorrido de su tira LED.](shot:light-letters)

En lugar de un texto puedes usar un {{ui:lightLetters.source.outline}}: selecciona primero un cuerpo plano, por ejemplo un corazón, un boceto o un logotipo importado, y haz clic en {{ui:lightLetters.useSelection}}, o elige un archivo SVG.

- **{{ui:lightLetters.depth}}:** los LED se ven como puntos sueltos cuando están demasiado cerca de la tapa. Como regla práctica, la tapa debería estar al menos tan lejos de los LED como lo están los LED entre sí: unos 17 mm con 60 LED por metro, 8 mm con 120. Las tiras COB no tienen puntos visibles y pueden ir más cerca. La nota bajo la imagen lo calcula para tu letrero.
- **{{ui:lightLetters.section.cover}}:** {{ui:lightLetters.cover.on}}, para que también se ilumine su canto, o a ras, {{ui:lightLetters.cover.in}}, con un borde oscuro. Imprímela en filamento blanco o translúcido, de 1 a 2 mm de grosor. {{ui:lightLetters.cover.fused}} es para impresoras con varios colores: la tapa y la pared salen como una pieza, y el fondo con la tira se encaja a presión por detrás.
- **{{ui:lightLetters.clearance}}** y **{{ui:lightLetters.grip}}:** la holgura empieza con la de tu impresora en cuanto la hayas medido con la [prueba de ajuste](chapter:printing). Unos nervios pequeños en la tapa la sujetan sin pegamento. Imprime primero una sola letra: si la tapa entra demasiado justa, dale más holgura; si queda floja, más apriete.
- **{{ui:lightLetters.section.strip}}:** elige su ancho; la mayoría miden 8 o 10 mm. Tumbada, ilumina la tapa directamente, pero una tira normal no se dobla hacia los lados, así que córtala por sus marcas en las curvas. {{ui:lightLetters.stripPlace.wall}}, sigue cada curva y cabe en letras más finas. Una ranura o unas guías bajas pueden marcar por dónde va. En una forma ancha, como un corazón, va en varias filas.
- **{{ui:lightLetters.section.mounting}}:** un agujero para el cable en la primera letra o en todas, aberturas de letra a letra, y agujeros de tornillo u ojos de cerradura en el fondo. En {{ui:lightLetters.base}} unes las letras con una barra por detrás, con una placa que sigue su contorno o con un rectángulo; si no, cada letra es un cuerpo aparte, lo que va bien para letreros más grandes que la cama de impresión.
- **Tus propios lugares:** los puntos azules de la imagen son el agujero del cable y los agujeros de fijación. Arrastra uno a donde lo quieras, o selecciónalo y usa las teclas de flecha. Un agujero del cable colocado en una pared sale a través de ella, así que el cable también puede salir por un lado o por abajo. {{ui:lightLetters.addCable}} y {{ui:lightLetters.addMount}} añaden uno, un doble clic quita uno, y {{ui:lightLetters.placesReset}} deja que el programa vuelva a elegir los lugares.
- **{{ui:lightLetters.section.stand}}:** para un letrero que se apoya en un estante o un mostrador. {{ui:lightLetters.stand.each}} te deja colocar las letras libremente, {{ui:lightLetters.stand.linked}} encajan entre sí por los lados con colas de milano, y {{ui:lightLetters.stand.whole}} lleva la palabra entera. Las letras se deslizan desde atrás con una cola de milano que usa la misma holgura que las tapas. La base es hueca: el cable baja por el pie de la letra y sale por una muesca en el borde inferior. Con {{ui:lightLetters.standScrews}} lleva agujeros para fijarla a una tabla. La imagen pequeña la muestra desde arriba, y también ahí arrastras los puntos.
- **{{ui:lightLetters.layout}}:** {{ui:lightLetters.layout.print}} deja cada pieza tumbada, lista para el laminador. {{ui:lightLetters.layout.assembled}} muestra el letrero terminado.

{{ui:lightLetters.ok}} construye las piezas como cuerpos CAD exactos en un solo conjunto. En un archivo 3MF o STEP son cuerpos separados, las carcasas oscuras y las tapas claras. El letrero conserva sus ajustes: {{ui:lightLetters.edit}}, en sus propiedades, vuelve a abrir la ventana y lo crea de nuevo en su sitio.

Unos consejos para montarlo: una carcasa oscura o negra mantiene la luz dentro, y lo que más brilla es una tira blanca bajo una tapa blanca. Prueba primero la tira y colócala antes de encajar las tapas. Usa solo tiras de bajo voltaje (5, 12 o 24 V) con una fuente de alimentación adecuada, nunca la tensión de la red en una carcasa impresa. El PLA se ablanda a unos 55 °C; para tiras potentes, un escaparate caluroso o el exterior, es mejor el PETG o el ASA.

## Soporte para tubo LED

{{ui:shape.tubeHolder}} abre la misma ventana para un letrero sin tapas: un canal abierto en el que se mete a presión un tubo LED, el flexible de silicona que se vende como neón flex. En {{ui:lightLetters.form}} cambias de uno a otro, así que cualquier palabra se puede hacer de las dos maneras.

Usa un cuerpo plano, un SVG o un texto. También sirve una línea que no esté cerrada: un SVG sin relleno o un boceto con {{ui:sketch.strokeOn}} activado. {{ui:lightLetters.way}} decide si el canal sigue el borde de la forma o el centro de sus trazos.

- **{{ui:lightLetters.tubeSize}}** y **{{ui:lightLetters.proud}}:** un tubo de 12 mm de alto que sobresale 4 mm queda metido 8 mm en su canal.
- **{{ui:lightLetters.bend}}** y **{{ui:lightLetters.corners}}:** un tubo curvado en exceso se dobla y deja de brillar ahí. El canal se redondea para él o el tubo se corta en la esquina. Donde nada de eso ayuda, la imagen está en rojo y la nota de debajo dice a partir de qué tamaño cabe el tubo.
- **{{ui:lightLetters.endRoom}}** y **{{ui:lightLetters.cutStep}}:** la ventana enumera los trozos que hay que cortar, letra por letra. Un tubo no se ramifica: donde se juntan trazos, un trozo pasa de largo y el otro termina al lado.
- **{{ui:lightLetters.tubeClearance}}** y **{{ui:lightLetters.grip}}:** imprime primero un trozo corto y pruébalo con tu tubo; hay diferencias de unas décimas de milímetro.

Cada trozo necesita sus propios cables. Salen por los agujeros de sus extremos y se unen detrás del letrero. Compra primero el tubo: su descripción indica el tamaño, el radio de curvatura y dónde se puede cortar.

## Texto en un arco de circunferencia

¿Quieres que las letras no vayan rectas, sino que sigan el borde de una moneda, una tapa o un anillo? Para eso está el ajuste {{ui:prop.textCurved}}.

![Un texto que sigue un círculo. Todas las letras se apoyan en una misma línea.](shot:curved-text)

En cuanto lo activas, el texto recorre el círculo. Todas las letras se apoyan en la misma línea base, tan regulares como en un texto normal. Hay cinco ajustes:

- **{{ui:prop.textRadius}}** (de 5 a 5000 mm): El radio del círculo por el que va la línea base de las letras. Las letras se quedan donde están; solo cambia su curvatura. El deslizador llega hasta 500 mm; escribe los valores mayores en el campo.
- **{{ui:prop.textLetterWidth}}** (de 25 a 400 %): Qué tan ancha se dibuja cada letra, en porcentaje de su propio ancho. Por debajo de 100 las letras se estrechan, por encima se ensanchan; su altura se mantiene y el arco que ocupan crece o se acorta con ellas. Por ejemplo, para un rótulo alto y estrecho en una moneda. En el texto recto lo hace {{ui:prop.textStretch}} con el marco.
- **{{ui:prop.textFullCircle}}:** Cierra el círculo: las letras se reparten de forma uniforme por toda la vuelta, de modo que el hueco entre la última letra y la primera es igual que entre las demás. Por ejemplo, para un anillo de fechas («1 2 3 … 31»), una esfera o una escala. Si el texto tiene espacios, en la unión también queda un espacio. La unión queda frente al centro del texto; gira el texto para moverla. Las letras conservan su tamaño; solo se reduce un texto demasiado largo para el círculo. Sin esta opción, un texto ocupa como máximo el 84 % del círculo. No disponible con {{ui:prop.textVertical}}.
- **{{ui:prop.textInward}}:** Lleva el texto de la parte de arriba del círculo a la de abajo. Las letras apuntan entonces con la cabeza hacia el centro.
- **{{ui:prop.textFlipped}}:** Da la vuelta solo a las letras, para que puedas leerlas desde el otro lado. El texto se queda en su sitio en el círculo.

Mientras el texto está seleccionado, un círculo azul fino muestra la circunferencia sobre la que corre la línea base, con una pequeña cruz en el centro. Ayuda a centrar el texto en un objeto redondo y a encontrar un radio adecuado. Sigue el radio y es solo una ayuda visual, nunca parte del modelo.

**El marco se ajusta a las letras.** Su tamaño y su centro son los del texto, así que las medidas, los tiradores, la alineación y la comprobación del volumen de impresión se refieren a lo que se imprime. Un texto que cierra su círculo ({{ui:prop.textFullCircle}}) conserva el centro del círculo como su centro: alineado al centro con un cilindro o un anillo, queda concéntrico sobre él. Al tirar de un tirador, el radio y el tamaño de letra crecen juntos, así que el texto no se deforma. El texto curvo de diseños guardados antes se abre con este marco; sus letras se quedan donde estaban. Cualquier otro texto curvo rodea un disco o un anillo con {{ui:inspector.textCentreOnCircle}} en sus ajustes: coloca el texto sobre el cuerpo, haz clic y el texto se mueve para que su círculo quede centrado en ese cuerpo.

> **Consejo:** En la parte de arriba del círculo, las letras quedan por fuera de la línea base; con {{ui:prop.textInward}} quedan por dentro, con la cabeza hacia el centro. Para que las letras quepan en un disco, el radio más el tamaño de letra debe ser menor que el radio del disco.

## Texto en tu propia curva

¿El texto debe seguir una onda o el contorno de una pieza en lugar de un círculo? Activa {{ui:prop.textPath}} en los ajustes del texto. Al principio el texto sigue una onda suave. Haz clic en {{ui:inspector.editTextPath}} o doble clic en el texto y la línea se abre en la vista de boceto, con los demás cuerpos alrededor. Dibújala como quieras, con rectas, arcos o curvas, y termina el boceto.

![Un texto que sigue su propia línea ondulada, visto desde arriba, con el interruptor En una curva propia activado en los ajustes.](shot:text-path)

- Debe ser una sola línea, abierta o cerrada.
- El texto queda centrado en la línea y se lee de izquierda a derecha. En una línea cerrada corre por fuera en el sentido de las agujas del reloj, con su centro arriba.
- **{{ui:prop.textPathUpright}}:** Las letras se mantienen verticales en lugar de inclinarse con la línea.
- **{{ui:prop.textPathOtherSide}}:** Pone el texto al otro lado de la línea; entonces corre en sentido contrario.
- Un texto demasiado largo para la línea recibe letras más pequeñas. En curvas cerradas las letras pueden tocarse o solaparse; ayuda una curva más amplia o más {{ui:prop.textSpacing}}.

La línea se queda en su sitio cuando cambias las palabras o el tamaño de letra. Solo se ve mientras el texto está seleccionado y nunca forma parte del modelo.

## Braille

{{ui:shape.braille}} convierte el texto en cúpulas en relieve de braille inglés según la norma ISO 17049. Elige {{ui:braille.grade1}} (predeterminado, letra por letra) o {{ui:braille.grade2}} (contracciones del inglés UEB, cargado bajo demanda) en {{ui:braille.grade}}. Escribe una o varias líneas en {{ui:braille.text}}: los signos de mayúscula, número, letra tras cifras y la puntuación se añaden automáticamente. También puedes pegar caracteres braille Unicode de 6 puntos (`U+2800`–`U+283F`, con `U+2800` como celda vacía) directamente en todas las opciones, solos o mezclados con texto normal. Los patrones de 8 puntos (`U+2840`–`U+28FF`) y otros caracteres no compatibles se omiten y se muestran debajo del campo. El texto que ya es braille en forma ASCII (BRF), tal como lo escribe un programa de transcripción o una fuente braille, se introduce con {{ui:braille.gradeAscii}}: cada carácter es una celda y no se traduce nada.

![Una placa braille: el texto convertido en puntos sobre una placa base, con el texto, el grado y la placa base en los ajustes.](shot:braille)

Los valores iniciales siguen la norma ISO 17049: 1,5 mm de {{ui:braille.dotDiameter}}, 0,5 mm de {{ui:braille.dotHeight}}, 2,5 mm de {{ui:braille.dotSpacing}}, 6,0 mm de {{ui:braille.cellSpacing}} y 10,0 mm de {{ui:braille.lineSpacing}}. Si un valor sale del rango ISO 17049 aparece un aviso discreto sin bloquear, y {{ui:braille.resetIso}} restablece los cinco valores a la norma.

Con {{ui:braille.plate}} activada (por defecto), los puntos descansan sobre una placa plana (2 mm de grosor y 3 mm de margen) lista para añadir a un modelo al final. Desactiva {{ui:braille.plate}} para obtener solo los puntos apoyados en el plano de trabajo y unirlos a cualquier superficie.

Para proteger la norma braille, los tiradores de tamaño nunca estiran los puntos: con {{ui:braille.plate}} activada, arrastrar o escribir el ancho o la profundidad cambia solo la placa a lo largo de ese eje (nunca menos que la cuadrícula de puntos, con los puntos centrados) y el tirador de altura cambia solo {{ui:braille.plateThickness}}. Al editar {{ui:braille.text}} se mantiene el tamaño personalizado de la placa mientras quepan los puntos y se amplía si hace falta; cambiar {{ui:braille.margin}} vuelve a un borde uniforme en los cuatro lados. Con {{ui:braille.plate}} desactivada no se muestran tiradores de tamaño. Hasta 1200 puntos, el cuerpo es un sólido CAD exacto con cúpulas esféricas, así que la exportación STEP y las herramientas de aristas funcionan directamente.

> **Consejo:** Imprime con una boquilla de 0,4 mm y la placa plana con los puntos hacia arriba para obtener las cúpulas más limpias y legibles al tacto.
