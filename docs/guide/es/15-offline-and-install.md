---
title: Instalar como aplicación, trabajar sin conexión y alojarlo tú mismo
summary: Abrir layerling como un programa normal, incluso sin red, y cómo hacerlo funcionar en tu propio ordenador.
---

## Instalar como aplicación

layerling se puede instalar como un programa normal. Así tiene su propio icono y su propia ventana, sin barra de direcciones. Después de la primera visita, se abre incluso **sin internet**. Tus diseños se quedan en tu ordenador. Merece la pena instalarlo: la aplicación arranca más rápido, porque no tiene que volver a cargarse cada vez, funciona sin internet y le ahorra trabajo al servidor. No pierdes nada, porque layerling te sigue avisando cuando sale una versión nueva. Eso también protege tus diseños: Safari en el Mac, el iPhone y el iPad borra los datos guardados de un sitio web que no se ha visitado en siete días, pero no los de una aplicación instalada.

La primera vez, layerling guarda su copia para trabajar sin conexión (unos 100 MB) en segundo plano. En cuanto está completa, una tarjeta abajo a la derecha dice {{ui:offlineReady.title}}. Espérala antes de desconectarte por primera vez. De los idiomas de la interfaz, la copia sin conexión contiene el inglés y los que usas aquí; elige otro una vez mientras tengas conexión y también funcionará sin ella.

Si tu navegador lo permite, en la página de inicio aparece un aviso con {{ui:installHint.install}}. Si no:

- **Chrome y Edge:** Haz clic en el icono de instalar que hay a la derecha de la barra de direcciones, o elige «Instalar como aplicación» en el menú del navegador.
- **Safari en el Mac:** Menú «Archivo» y luego «Añadir al Dock».
- **Safari en iPhone y iPad:** Icono de compartir y luego «Añadir a pantalla de inicio».
- **Firefox:** en Windows, desde la versión 143, haz clic en el icono «Añadir pestaña a la barra de tareas», a la derecha de la barra de direcciones; en una ventana privada no aparece. Tus diseños se quedan como están. En los demás sistemas, layerling se abre sin conexión en una pestaña.

Puedes cerrar el aviso de la página de inicio con {{ui:installHint.dismiss}}. Si abres por segunda vez la aplicación instalada en Chrome o Edge, trae al frente la ventana que ya está abierta en lugar de abrir otra.

En un ordenador, un layerling instalado con Chrome o Edge se registra además como programa para los archivos `.lyl`: un doble clic en un diseño, en el explorador de archivos, lo abre en layerling, y [[Ctrl]]+[[S]] guarda en ese mismo archivo. Hace lo mismo con los archivos `.stl` y `.3mf`, que se abren como un diseño nuevo, igual que con {{ui:dashboard.importGeometry}} en la página de inicio. Para que layerling sea el programa predeterminado para ellos, elígelo en Abrir con y deja que el sistema lo use siempre. En Android no funciona, porque allí el navegador no permite asociar tipos de archivo a las aplicaciones web instaladas; abre el diseño con {{ui:dashboard.importGeometry}} en la página de inicio.

## Actualizaciones

Cuando hay una versión más reciente, layerling lo indica en la página de inicio. En {{ui:dashboard.updateBannerLink}} puedes leer qué ha cambiado. El número de versión está abajo a la derecha. En layerling.com tienes la versión nueva en cuanto recargas la página. Una copia que se ejecuta en tu propio ordenador muestra en su lugar {{ui:dashboard.updateBannerLocalLink}}: cierra la ventana «layerling server» y vuelve a arrancar layerling con «Start layerling», y descargará la actualización por sí sola.

En layerling.com y en otros servidores web, una página abierta se da cuenta sola de que hay una actualización. Pregunta al servidor por su versión de vez en cuando, cuando vuelves a la pestaña y, en el acto, si ha desaparecido algún archivo del programa que necesita. Si entretanto se ha instalado algo nuevo, una tarjeta abajo a la derecha te lo dice y enumera las novedades. {{ui:newVersion.reload}} guarda primero en el navegador el diseño que tienes abierto y luego vuelve a cargar la página; el diseño vuelve tal como lo dejaste. {{ui:newVersion.later}} aparta la tarjeta durante 15 minutos. No tardes mucho en recargar: una página que se queda en la versión antigua puede cargar partes de la nueva que no encajan con ella. La misma tarjeta aparece cuando eso ya ha pasado: los procesos de CAD en segundo plano, que solo se cargan la primera vez que los necesitas, indican de qué compilación son y, si no es la de la página (después de una actualización o con una copia guardada de una versión antigua), la tarjeta te pide que recargues antes de que las dos partes dejen de entenderse.

Cuando layerling está abierto en varias pestañas, se vigilan unas a otras: si otra pestaña ya tiene una versión más reciente, un aviso en la parte de abajo de la pestaña antigua te pide que la recargues. Y si el mismo diseño está abierto en dos pestañas, las dos te avisan, porque guardan automáticamente y se sobrescribirían la una a la otra. Si abres layerling en otra pestaña cuando ya hay una abierta, la nueva te propone seguir en la antigua y se ofrece a cerrarse. Si quieres dos pestañas a propósito, por ejemplo para tener dos diseños uno al lado del otro, haz clic en {{ui:tabs.keepHere}} en esa pestaña nueva. Esta guía también se abre en una pestaña propia: mientras layerling está abierto al lado, su botón de arriba a la derecha dice «Volver al editor» y cierra la guía en lugar de abrir el editor por segunda vez.

## Idioma y aspecto

El idioma se elige arriba a la derecha, en la lista de idiomas. El tema, a su lado, ofrece {{ui:theme.short.system}} (sigue al sistema operativo), {{ui:theme.short.light}}, {{ui:theme.short.silver}}, {{ui:theme.short.dark}} y {{ui:theme.short.graphite}}, un gris oscuro neutro.

Si solo necesitas unos pocos, {{ui:common.languageChoose}} al final de la lista deja solo los que marques; {{ui:common.languageShowAll}} los devuelve todos.

## Alojarlo tú mismo

layerling es software libre (AGPL-3.0) y puedes hacerlo funcionar en tu propio ordenador o servidor, por ejemplo en un taller, una asociación o un colegio. Hay varias formas, que se describen en el [README de GitHub](https://github.com/henmedia/layerling/blob/main/README.es.md#primeros-pasos):

- **Inicio rápido en Windows:** Una sola línea en PowerShell lo instala todo y crea un acceso directo en el escritorio. Si layerling ya está en marcha, otro doble clic no arranca un segundo servidor: solo abre la página.
- **Docker:** Para NAS y servidores domésticos, sin necesidad de instalar Node.js. Cada versión se publica como imagen lista para usar, `henmedia/layerling`, en Docker Hub (y también como `ghcr.io/henmedia/layerling`), para amd64 y arm64; `docker run -d -p 3000:3000 -v layerling-thumbnails:/app/.codex/project-thumbnails henmedia/layerling:latest` la pone en marcha, y en un NAS la buscas en el registro del gestor de contenedores. El volumen `layerling-thumbnails` conserva las imágenes de vista previa de la página de inicio al actualizar; sin él, desaparecen cada vez que se vuelve a crear el contenedor, hasta que abres el diseño.
- **Exportación estática:** El resultado son archivos normales que cualquier servidor web puede servir. Tienen que ir en la raíz de una dirección (`https://layerling.example.com/` o `http://192.168.0.5:8080/`), no en una subcarpeta ni abiertos desde el disco; el README explica los pasos. Con una carpeta `store` con permiso de escritura junto a `index.html` y PHP en el servidor, se convierte además en el almacenamiento compartido de los diseños.

El puente MCP para asistentes de IA solo existe en el servidor de desarrollo o en una copia que alojes tú mismo y que lo active: consulta [Construir con una IA](chapter:ai-with-mcp).

## Usar layerling en colegios y clases

layerling no necesita cuenta ni registro, así que una clase puede empezar de inmediato en el navegador o en la aplicación instalada sin conexión. Los códigos de clase integrados, los inicios de sesión de alumnos o las listas de seguimiento de tutoriales no forman parte de layerling a propósito, pero sus ajustes y opciones de servidor cubren las configuraciones habituales de un aula:

- **Controles familiares y una barra de herramientas despejada:** {{ui:workspace.classicLook}} configura el plano de trabajo blanco, la cuadrícula milimétrica, las líneas de arista y la luz superior conocidos de Tinkercad, y {{ui:workspace.selectBeforeMoving}} evita arrastres accidentales. Para cursos más jóvenes, {{ui:workspace.simpleMode}} (un enlace terminado en `?mode=simple`, o `LAYERLING_SIMPLE_MODE=always` en un servidor) reduce la cinta y la biblioteca de formas a las herramientas esenciales, agranda los botones y quita los enlaces externos de la página de inicio. En un servidor propio, `LAYERLING_EDITOR_PROFILE` permite adaptar herramientas concretas de la cinta y valores predeterminados para cada clase.
- **Diseños de partida e instrucciones de la práctica:** Un archivo `.lyl` no solo lleva los cuerpos 3D y su historial, sino también [notas](chapter:measuring-and-notes) fijadas en el plano de trabajo o en las piezas y [{{ui:editor.attachments}}](chapter:files-and-saving) (fichas de trabajo en `.md`, `.txt`, imágenes o PDF). Entrega un archivo `.lyl` inicial a medio hacer para que el alumnado lo abra, o déjalo en una carpeta compartida del servidor donde elijan {{ui:dashboard.openCopy}} para que cada estudiante trabaje en su propia copia sin alterar la plantilla.
- **Almacenamiento central en la red o el servidor del centro:** En ordenadores compartidos del aula donde se borran los datos del navegador o el alumnado cambia de puesto, ejecuta layerling con `LAYERLING_SHARED_PROJECTS_DIR` y `LAYERLING_NEW_DESIGNS_ON_SERVER=always` (consulta [`docs/docker`](https://github.com/henmedia/layerling/blob/main/docs/docker/README.md)) para que {{ui:dashboard.newOnServer}} quede fijo activado y cada diseño se guarde como archivo `.lyl` en el servidor.
- **Carpetas separadas por estudiante y revisión docente:** En una red local de aula de confianza, las subcarpetas por grupo o estudiante dentro de la carpeta compartida del servidor permiten al docente abrir cualquier diseño directamente desde la página de inicio cuando alguien necesita ayuda. Donde cada estudiante deba iniciar sesión y ver únicamente sus propios archivos, coloca delante de layerling un proxy inverso con autenticación (HTTP Basic Auth o el inicio de sesión único del centro, como Authelia, oauth2-proxy o Cloudflare Access) y define `LAYERLING_USER_HEADER`: cada estudiante obtiene una carpeta aislada `.users/<user>/`, mientras que el profesorado puede revisar, copiar archivos en ella o abrir cualquier `.users/<user>/*.lyl` desde el directorio del servidor.
- **Acceso para docentes:** Pon en `LAYERLING_TEACHERS` los nombres de inicio de sesión de los docentes, separados por comas (por ejemplo `LAYERLING_TEACHERS=profe@escuela.es`). Su pestaña del servidor muestra entonces una carpeta {{ui:shared.studentsFolder}} con las carpetas de todos los alumnos, solo lectura: al abrir el diseño de un alumno se crea una copia en la carpeta propia del docente, y el archivo del alumno queda como está.
- **Una herramienta de clases ya hecha:** [classling](https://github.com/ProggroP/classling) es un proyecto independiente (AGPL-3.0), no forma parte de layerling y no lo hemos probado. Los profesores crean clases con un código, los alumnos entran con el código de la clase y un apodo, sin correo electrónico, y los profesores reparten diseños de partida y ven el trabajo de todos. Funciona en un alojamiento PHP normal delante de la exportación de layerling sin modificar y usa `LAYERLING_USER_HEADER` y `LAYERLING_TEACHERS`.

## Ayuda y comentarios

- En el editor, el grupo {{ui:editor.group.help}} contiene la {{ui:editor.guide}}, con los pasos más importantes, y el resumen de los [atajos de teclado](chapter:shortcuts). Cada apartado de la guía rápida tiene un signo de interrogación que lleva al capítulo correspondiente de esta guía. Arriba en la guía rápida, {{ui:guide.fullGuide}} abre esta guía; la búsqueda de comandos ([[Ctrl]]+[[K]]) también la encuentra.

![La guía rápida en el editor. Arriba aparecen vídeos hechos por otras personas, y cada apartado tiene un signo de interrogación.](shot:quick-guide)

- Las preguntas, las sugerencias y los informes de errores son bienvenidos en el [foro](https://forum.drucktipps3d.de/forum/board/127-layerling/) y en [GitHub](https://github.com/henmedia/layerling/discussions).
- Lo que ha cambiado en cada versión está en las notas de la versión, que encontrarás en la parte de abajo de la página de inicio y del editor.
