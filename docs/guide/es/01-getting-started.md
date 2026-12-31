---
title: Primeros pasos
summary: De la hoja en blanco a tu primera pieza para la impresora 3D en cinco minutos, sin crear ninguna cuenta y sin instalar nada.
---

layerling es un programa de diseño para impresión 3D que funciona directamente en el navegador. Construyes una pieza con formas sencillas, le haces orificios, redondeas sus aristas y la envías a tu laminador (*slicer*). No hay que instalar nada ni registrarse. Lo que construyes se queda en tu ordenador.

![La página de inicio de layerling: arriba, «Crear nuevo diseño 3D»; debajo, tus diseños y la guía rápida.](shot:start-page)

## Crear un diseño

Abre [layerling.com](https://layerling.com/). En la página de inicio, haz clic en {{ui:dashboard.createDesign}}. Se abre el editor con un plano de trabajo vacío: la cuadrícula sobre la que va tomando forma todo.

Si ya tienes un archivo con el que quieres seguir trabajando, usa {{ui:dashboard.importGeometry}}. Sirve tanto para diseños de layerling (`.lyl`) como para archivos STL, OBJ, 3MF, STEP, SVG, DXF, PNG o JPG. También puedes arrastrar el archivo desde el explorador de archivos hasta la página de inicio.

Todos tus diseños aparecen después en la página de inicio, con una imagen de vista previa. Se guardan en el almacenamiento de tu navegador, automáticamente después de cada cambio, así que no hay botón de guardar. **layerling no se hace responsable de los diseños guardados en el navegador.** Un navegador puede fallar, o una actualización suya puede dar problemas, así que de vez en cuando haz una copia de seguridad de tus diseños con {{ui:dashboard.backupAll}}, en la página de inicio, o guárdalos como archivos. Una copia de seguridad se recupera con {{ui:dashboard.restoreBackup}}. Cómo meter diseños en un archivo y pasárselos a otras personas lo explica [Archivos y guardado](chapter:files-and-saving). Si quieres un aviso, activa {{ui:workspace.confirmTabClose}} en los ajustes (la rueda dentada de la fila del título): el navegador preguntará antes de cerrar o recargar una pestaña con un diseño abierto. Este ajuste vale para todos los diseños de este navegador.

## El editor de un vistazo

![El editor con sus zonas rotuladas: arriba la cinta, a la izquierda el cubo de vista con la barra de vista debajo, a su lado el mensaje de estado y la lista de objetos, a la derecha las propiedades de la forma seleccionada.](shot:editor-areas)

- **Arriba** está la **cinta**, ordenada por tareas: {{ui:editor.group.clipboard}}, {{ui:editor.group.history}}, {{ui:editor.group.shapes}}, {{ui:editor.group.visibility}}, {{ui:editor.group.combine}}, {{ui:editor.section.mirrorPattern}}, {{ui:editor.section.splitShape}}, {{ui:editor.section.edgesWalls}}, {{ui:editor.section.surface}}, {{ui:editor.group.arrange}}, {{ui:editor.group.print}} y {{ui:editor.group.file}}; {{ui:editor.group.help}} está encima, en la fila del título, y la casa junto a las pestañas te devuelve a la página de inicio, con el botón más ({{ui:dashboard.createDesign}}) a su lado para empezar un diseño nuevo al momento. Cuando la ventana es demasiado estrecha para todos los grupos, los que menos se usan se pliegan en un solo botón bajo su nombre, con una flechita del color del grupo colgando debajo: señálalo o tócalo y sus herramientas se abren debajo. {{ui:editor.group.history}} plegado es la excepción: su botón es el propio {{ui:editor.tool.undo}}, y solo la flecha de debajo abre {{ui:editor.tool.redo}} y lo demás. El botón de {{ui:editor.group.shapes}} lleva la misma flecha: deja el ratón sobre ella y se abre la biblioteca de formas, que se cierra poco después de que el ratón la deje, salvo que hagas clic en el botón, trabajes en la biblioteca o la fijes. La chincheta de arriba a la derecha, a la izquierda de la lupa, mantiene en cambio todos los grupos abiertos. Pasa el ratón por encima de un icono para ver su nombre, también si está en gris; {{ui:interactiveHelp.title}} (el signo de interrogación de {{ui:editor.group.help}}, o Mayús+F1) explica cualquiera de ellos con un clic y te lleva a su apartado de esta guía. Allí donde veas un pequeño signo de interrogación, por ejemplo en los ajustes de una forma, en la biblioteca de formas o en las ventanas de herramientas, te lleva directamente al capítulo de esta guía que trata ese tema. Un icono en gris dice además qué le falta, por ejemplo {{ui:editor.needs.oneBody}} o {{ui:editor.needs.locked}}. ¿No encuentras una herramienta? Pulsa [[Ctrl]]+[[K]] y escribe su nombre; un diseño vacío te lo recuerda abajo en la vista.
- **En el centro** está el plano de trabajo. Ahí colocas las formas, las ajustas a tu gusto y ves el resultado.
- **A la derecha** está el **panel de propiedades** de la forma seleccionada: color, medidas, posición y todo lo demás que define la forma. Escribir números es más exacto que arrastrar.
- **A la izquierda** está la **barra de vista**, con el **cubo de vista** encima. Con ellos te mueves por la escena; tienes más detalles en [Vista y plano de trabajo](chapter:view-and-workplane).
- **Junto a la barra de vista** se abre la **lista de objetos** ([[Ctrl]]+[[Mayús]]+[[O]]), con todas las formas del diseño. Más en [Seleccionar y organizar](chapter:select-and-arrange).
- **En la esquina superior izquierda de la vista** aparece el **mensaje de estado** cuando layerling tiene algo que decirte, por ejemplo qué espera de ti una herramienta. Si no hay nada que decir, no está. Tras un paso como una unión dice brevemente qué se hizo y ofrece {{ui:shortcuts.undo}}; {{ui:workspace.showStepNotices}} en los ajustes desactiva estos mensajes.
- Las **ventanas de herramientas** se abren sobre el plano de trabajo cuando empiezas una herramienta como el redondeo, el patrón o el vaciado. Apártalas por su barra de título cuando tapen algo.
- **Arriba del todo** cambias entre {{ui:editor.modeGeometry}} y {{ui:editor.modeSketch}}, cambias el nombre del diseño y eliges el idioma y el tema.

## Los botones alrededor de la zona de trabajo

Pasa el ratón por encima de un botón para ver su nombre. Si no tienes claro qué hace un botón, haz clic en {{ui:interactiveHelp.title}}, en el grupo {{ui:editor.group.help}} ([[Mayús]]+[[F1]]), y después en el botón. Estos son los que más se preguntan.

### Pegar

{{ui:editor.tool.paste}} ([[Ctrl]]+[[V]]) añade al diseño lo que hayas copiado con {{ui:editor.tool.copy}}. {{ui:common.duplicate}} copia y pega en un solo paso. Al pegar, cada pieza queda un poco al lado de donde estaba. Las piezas que vienen de otro programa pueden caer lejos de la placa, y para ellas está {{ui:workspace.pasteCentered}} en los ajustes, dentro de {{ui:workspace.controls}}: al pegar, las piezas se juntan en el centro del plano de trabajo y bajan hasta él. Para pegar en un lugar concreto, haz clic derecho allí y elige {{ui:contextMenu.pasteHere}}, o señala el lugar y pulsa [[Ctrl]]+[[Mayús]]+[[V]]. Las piezas llegan juntas con su centro a ese lugar y quedan apoyadas en el plano de trabajo. Con la {{ui:inspector.snapGrid}} activada, ambas formas respetan sus pasos: la copia de una pieza que está en la cuadrícula también queda en ella.

### Eliminar

{{ui:common.delete}} ([[Supr]]) quita las formas seleccionadas. {{ui:editor.tool.undo}} las recupera.

### Desagrupar

{{ui:editor.tool.ungroup}} ([[Ctrl]]+[[Mayús]]+[[G]]) vuelve a separar el grupo seleccionado en las formas con las que se hizo. También separa un cuerpo hecho de un boceto con varios contornos independientes en un cuerpo por contorno, cada uno con su propio boceto.

### Ajustes del espacio de trabajo

{{ui:editor.workspaceSettings}} abre los ajustes de la zona de trabajo: unidad, tamaño de la placa, impresora, cuadrícula, colores, luz y más. Tienes más detalles en [Vista y plano de trabajo](chapter:view-and-workplane).

### Tema

{{ui:common.theme}}, arriba del todo, elige el aspecto de layerling: como el de tu sistema, claro, plata, oscuro o grafito.

### Cambiar nombre del diseño

= {{ui:dashboard.nameAndDescription}} abre una sola ventana para el nombre y la descripción del diseño.

{{ui:editor.renameProject}}: el lápiz que hay junto al nombre, arriba del todo. Escribe el nombre nuevo y pulsa [[Intro]]. El botón de al lado, {{ui:dashboard.nameAndDescription}}, abre una sola ventana para ambas cosas, el nombre y la descripción.

### Nombre del diseño

El nombre del diseño ({{ui:confirm.projectName}}) está arriba del todo. Haz clic en él, escribe y pulsa [[Intro]] para conservar el nombre.

### Opciones de visibilidad

{{ui:editor.visibilityOptions}}, la flecha que hay junto al icono del ojo, reúne lo que puedes mostrar u ocultar: la lista de objetos, todo lo que hayas ocultado, todo menos la selección ({{ui:contextMenu.hideOthers}}), las notas y los voladizos de la impresión. Tienes más detalles en [Seleccionar y organizar](chapter:select-and-arrange).

### Ocultar selección

{{ui:editor.tool.hideSelected}} ([[Ctrl]]+[[H]]) oculta las formas seleccionadas. Siguen en el diseño y en la lista de objetos; {{ui:editor.visibilityOptions}} las vuelve a mostrar.

### Buscar comandos

{{ui:palette.open}}: escribe lo que buscas, ya sea una herramienta, una forma o un ajuste, y haz clic en el resultado.

### Ocultar la barra de vista

{{ui:camera.hide}} recoge la barra de vista de la izquierda y deja más sitio a la zona de trabajo; {{ui:camera.show}} la vuelve a mostrar.

### Cuadrícula de ajuste

{{ui:inspector.snapGrid}}, al final de las propiedades, es el paso al que se ajustan los movimientos y los cambios de tamaño. A su lado, el pequeño interruptor **mm | in** cambia la unidad. Tienes más detalles en [Vista y plano de trabajo](chapter:view-and-workplane).

### Unidad y escala

El interruptor **mm | in**, junto a {{ui:inspector.snapGrid}}, cambia en este diseño la unidad, la cuadrícula de la placa y el paso de ajuste. Cuando el diseño incluye bloques de construcción o usa unidades **stud**, aparece un tercer botón {{icon:BrickUnitIcon}} junto a ellos. El botón de la unidad activa muestra la escala elegida en los ajustes (cm, m o ft en lugar de mm o in) y su descripción emergente indica la escala completa, por ejemplo 1:10 (centímetros).

### El pie de página

En la parte de abajo de la ventana: {{ui:dashboard.sponsor}} lleva a la página donde puedes apoyar el proyecto; {{ui:dashboard.userGuide}} abre esta guía; {{ui:dashboard.faq}} abre su página de preguntas frecuentes; {{ui:dashboard.forum}} lleva al sitio para preguntas, ideas e informes de errores (las discusiones de GitHub; en alemán, el foro de drucktipps3d); **Facebook** lleva al grupo de usuarios allí; {{ui:editor.bugReport}} genera un ZIP para un informe de error; **GitHub** lleva al proyecto en GitHub, y el número de versión abre las notas de la versión. Los enlaces al aviso legal y a la política de privacidad son responsabilidad de quien gestiona la copia de layerling que usas. En la página de inicio, {{ui:dashboard.shortcutsLink}} abre la lista de atajos de teclado, y el aviso legal y la política de privacidad están en la línea pequeña de abajo, junto a la nota de marca. **Logos**, junto a **Facebook** en la página de inicio, lleva a los logotipos, banners de perfil e insignias para descargar.

### Modo concentración

= Da más espacio al trabajo ocultando la barra de título y el pie de página; pulsa el botón de salida en la barra compacta de enfoque o [[Ctrl]]+[[Mayús]]+[[F]] para volver.

En una pantalla pequeña, {{ui:focusMode.enter}} cede la fila del título y el pie de página al trabajo: lo activan el botón con las dos flechas hacia fuera arriba a la derecha, [[Ctrl]]+[[Mayús]]+[[F]] o la búsqueda de comandos. La cinta sube y la vista llega hasta el borde de la ventana. Una pequeña barra bajo la cinta conserva la casa para la página de inicio, el botón más para {{ui:dashboard.createDesign}}, las pestañas {{ui:editor.modeGeometry}} y {{ui:editor.modeSketch}}, la lupa, los ajustes y el botón con las dos flechas hacia dentro, que termina el modo; arrastra la barra por su asa a otro sitio, y un doble clic en el asa la devuelve. layerling recuerda la elección en este navegador y, mientras el navegador ocupa toda la pantalla (F11), pasa solo al modo concentración.
La barra también muestra el nombre del diseño; haz clic en él para cambiarlo sin salir del modo concentración.
Si dejas reposar el puntero del ratón en el borde inferior de la ventana, el pie de página reaparece sobre la vista y vuelve a ocultarse poco después de apartarlo.

### Vista previa y presentación

Para mirar el modelo sin el editor alrededor, [[Ctrl]]+[[Alt]]+[[P]] activa la {{ui:viewMode.preview}}: desaparecen la cinta, la fila del título, el pie, la lista de objetos, las propiedades y la barra de la cámara, y se quedan el plano de trabajo con su rejilla y el cubo de vista. [[Ctrl]]+[[Alt]]+[[F]] activa la {{ui:viewMode.presentation}}: solo queda el modelo, sin plano de trabajo ni selección, y el navegador llena la pantalla, para enseñar un diseño o para una captura de pantalla limpia. La misma tecla, [[Esc]] o el botón de arriba a la derecha lo devuelve todo como estaba; ambas están también en la búsqueda de comandos. También funcionan en un boceto abierto: en la vista previa se sigue dibujando, y [[Esc]] termina primero la línea, la herramienta y la selección, y después la vista; la presentación muestra solo el dibujo, para moverlo y ampliarlo, sin la plataforma giratoria. En la presentación, [[T]] o el botón {{ui:viewMode.turntable}} gira la vista despacio alrededor del modelo, para mostrarlo o para un vídeo corto de pantalla; arrastrar con el ratón la detiene. Con varias placas de impresión, el plato giratorio gira alrededor de las piezas de la placa actual, y al salir de la presentación vuelven la vista y el zoom que tenías. {{ui:viewMode.save}}, al lado, crea un archivo de una vuelta completa para enviarlo, por ejemplo a un cliente: un vídeo de 12 segundos o un GIF animado que se reproduce solo en muchos correos y foros. Empieza con el ángulo y el zoom que ves, muestra solo el modelo y lleva el nombre del diseño; [[Esc]] lo cancela. {{ui:viewMode.background}} da a la presentación un color propio para que destaquen las piezas blancas o muy claras: uno de los colores listos, cualquiera del campo de color o un valor hexadecimal. La elección se mantiene para la próxima vez y vale también para el archivo guardado, mientras el editor conserva su fondo; {{ui:viewMode.backgroundEditor}} la deshace. Un boceto se muestra sobre el color de su hoja. {{ui:viewMode.text}} pone unas líneas en una esquina junto al modelo, por ejemplo su nombre, el cliente y la fecha, en los colores que elijas y con o sin un recuadro detrás. También salen en el archivo guardado. Pertenecen al diseño y van en su archivo `.lyl`, donde las puede leer cualquiera a quien se lo pases. {{ui:viewMode.explode}} separa las piezas con un control deslizante y muestra cómo encajan: con {{ui:viewMode.explodeAll}} se alejan del centro; si no, a lo largo de X, Y o Z. A lo largo de un eje, la primera pieza se queda en su sitio y las demás se alejan en el orden en que están apiladas; en una caja es Z, con la placa, la tapa y los tornillos encima. Las piezas de un conjunto se mueven por separado; un grupo, como una sola. El archivo guardado muestra las piezas como las tiene el control. El diseño no cambia, y cada presentación empieza en 0 %.

![El modo de vista previa: solo quedan el plano de trabajo con su cuadrícula, el cubo de vista y el modelo, y arriba a la derecha el botón Salir de la vista previa.](shot:preview-mode)

## Tu primera pieza

Como ejemplo, vamos a construir un cubo con un orificio.

1. Haz clic en {{ui:editor.addShape}}, en la cinta, y elige {{ui:shape.box}}. La forma se queda pegada al puntero del ratón. Un clic en el plano de trabajo la deja en su sitio.
2. A la derecha, fija las medidas, por ejemplo 40 mm de largo, 40 mm de ancho y 20 mm de alto.
3. Coloca del mismo modo un {{ui:shape.cylinder}} en el centro, de 14 mm de diámetro y 30 mm de alto. Tiene que ser más alto que el cubo para atravesarlo de arriba abajo.
4. Selecciona el cilindro y haz clic en {{ui:inspector.hole}}, a la derecha. Se vuelve transparente: el sólido se ha convertido en una herramienta que quita material.
5. Selecciona las dos formas y haz clic en {{ui:editor.tool.group}}. El cubo ya tiene un orificio.

![El cilindro es un orificio y sobresale por encima del cubo.](shot:hole-before)

![Después de agrupar, el cubo tiene un orificio que lo atraviesa.](shot:hole-after)

Así se hacen orificios, ranuras y huecos. El capítulo [Sólidos y orificios](chapter:solids-and-holes) lo explica con detalle.

## Novedades desde tu última visita

= Abre la lista de novedades de cada versión, de la más reciente a la más antigua.

Cuando vuelves a abrir layerling después de una actualización, una tarjeta en la página de inicio muestra lo que se ha añadido desde tu última visita: cada versión publicada desde entonces, empezando por la más reciente. Si llevabas mucho tiempo sin entrar, desplázate hacia abajo dentro de la tarjeta. Debajo, {{ui:whatsNew.earlier}} añade también las versiones anteriores a tu última visita. Ciérrala con {{ui:whatsNew.dismiss}} y no volverá a aparecer hasta la próxima actualización. {{ui:whatsNew.footerLink}}, en el pie de la página de inicio, vuelve a mostrar las últimas novedades cuando quieras. En el editor, el botón {{ui:whatsNew.footerLink}} junto a {{ui:editor.guide}}, arriba a la derecha, o la búsqueda de comandos abre la misma lista; se queda abierta junto a tu diseño mientras pruebas lo nuevo. El navegador recuerda la última versión que viste, y nada sobre ti sale de él.

De vez en cuando aparece encima una segunda tarjeta: un aviso del autor de layerling, por ejemplo sobre una pausa en la que las respuestas tardan más. Solo se muestra en los días para los que está pensada, y {{ui:announcement.hide}} la oculta. Algunos avisos, como una felicitación de fiestas, se quedan fijos los primeros días y solo después se pueden ocultar.

En una copia de layerling instalada en tu propio ordenador o servidor, el aviso «Actualización disponible» tiene un botón, {{ui:update.previewShow}}, que muestra lo que trae la actualización antes de instalarla. La lista se descarga de GitHub solo cuando pulsas el botón.

## Del diseño a la impresión

Cuando tu pieza esté lista, haz clic en {{ui:editor.export}}, elige STL o 3MF y descarga el archivo. Ábrelo en tu laminador, por ejemplo Bambu Studio, PrusaSlicer, OrcaSlicer o Cura. Si eliges tu impresora en los ajustes, ves mientras construyes si la pieza cabe en la cama. Tienes más detalles en [Impresión](chapter:printing).

> **Consejo:** Si vienes de Tinkercad, te orientarás enseguida: la placa, las formas, sólidos y orificios, agrupar, alinear y reflejar funcionan casi igual. Lo nuevo es sobre todo el chaflán y el redondeo, el vaciado, las roscas y los bocetos. También puedes traer tus propios diseños de Tinkercad, consulta [Archivos: guardar y compartir](chapter:files-and-saving).
