# Read Frog Exporter

[English](../README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · **Español** · [Русский](README.ru.md) · [Türkçe](README.tr.md) · [Tiếng Việt](README.vi.md)

> Este documento es una traducción automática; la [versión en inglés](../README.md) es la que manda. Las correcciones de hablantes nativos son bienvenidas: abre un pull request directamente sobre este archivo.

Una extensión de navegador que guarda una página web traducida por [Read Frog](https://github.com/mengxi-ream/read-frog) como un documento limpio: una nota Markdown en tu bóveda de Obsidian, una descarga Markdown o un PDF.

No traduce nada. Cuando lanzas una **exportación** (Export), lee las **unidades de traducción** (Translation Unit) que Read Frog ya ha colocado en la página, construye con ellas un **documento** (Document: título, encabezados, párrafos, listas, citas, código, tablas, imágenes) y lo envía a un **destino** (Destination).

> **Proyecto no oficial.** Read Frog Exporter no está afiliado a Read Frog ni a sus autores, ni cuenta con su respaldo o mantenimiento. Read Frog no tiene función de exportación ni interfaz para extensiones ([mengxi-ream/read-frog#1231](https://github.com/mengxi-ream/read-frog/issues/1231)), así que esta extensión lee de la página lo que Read Frog ha producido y nunca escribe en la página ([ADR 0001](../docs/adr/0001-read-only-dom-integration-with-read-frog.md)).

Los términos en **negrita** están definidos en [GLOSSARY.md](../GLOSSARY.md) (en inglés).

## Instalación (modo de desarrollador)

La extensión no está publicada en ninguna tienda de extensiones. El navegador compatible es Chrome (u otro navegador Chromium).

Cada merge a `main` publica un zip listo para instalar en la página de [Releases](https://github.com/yysu-org/read-frog-export/releases). Descarga `read-frog-export-<version>-chrome.zip` de la última release, descomprímelo y sigue los pasos 2–4 de abajo eligiendo la carpeta descomprimida. Para compilarla tú mismo:

1. Instala [Node.js](https://nodejs.org/) y [pnpm](https://pnpm.io/) y compila:

   ```sh
   pnpm install
   pnpm build
   ```

   Esto escribe la extensión sin empaquetar en `.output/chrome-mv3/` y un zip en `.output/read-frog-export-<version>-chrome.zip`.
2. Abre `chrome://extensions` y activa el **Modo de desarrollador**.
3. Haz clic en **Cargar descomprimida** y elige la carpeta `.output/chrome-mv3`.
4. Si quieres, fija Read Frog Exporter en la barra de herramientas.

La extensión solo pide `activeTab`, `scripting`, `storage`, `clipboardWrite` y `downloads`. No tiene permisos de host: solo lee una página cuando haces clic en su botón de la barra de herramientas o pulsas uno de sus atajos en esa pestaña.

## Uso

Primero traduce una página con Read Frog, en **modo bilingüe** (Bilingual Mode) o en **modo solo traducción** (Translation-only Mode), y luego expórtala.

### Ventana emergente

Haz clic en el botón de la barra de herramientas para abrir la ventana emergente:

- **Disposición** (Layout) elige cómo ordena el Markdown el **original** (Original) y la **traducción** (Translation) (consulta [Ajustes](#ajustes)). La elección se guarda en el mismo ajuste que en la página de ajustes.
- **Guardar en Obsidian** (cuando hay un nombre de bóveda) o **Descargar Markdown** (cuando no lo hay) exporta la página como Markdown.
- **Exportar PDF** abre una página de impresión y el diálogo de impresión del navegador.
- **Traducir toda la página y luego exportar** ejecuta un **desplazamiento de finalización** (Completion Scroll) y después la exportación Markdown. Siempre pregunta antes, porque hacer que Read Frog traduzca el resto de la página puede consumir tu cuota de traducción de pago.

Después de exportar, la ventana emergente indica cuántas **unidades de traducción** están **traducidas** (Translated) del total encontrado. En **modo solo traducción** también indica que el **original** no está disponible. Con **Traducción omitida** (Translation Omitted) solo indica que el Markdown contiene el texto original.

Cuando no hay nada que exportar, no se genera ningún archivo y la ventana emergente explica por qué:

- la página no tiene ninguna **traducción** («Traduce primero la página con Read Frog»);
- la página muestra rastros de Read Frog, pero no se encuentra ninguna **unidad de traducción**. Normalmente significa que una actualización de Read Frog cambió su marcado; el mensaje enlaza al [gestor de incidencias](https://github.com/yysu-org/read-frog-export/issues) para que puedas informar;
- con **Traducción omitida**, el **modo solo traducción** de Read Frog ha sustituido al menos un **original** en la página («cambia Read Frog al modo bilingüe»). No se exporta nada, ni siquiera las unidades cuyo **original** sigue ahí.

Con **Traducción omitida**, una página que aún no tiene ninguna **traducción** se puede exportar igualmente, siempre que se encuentren sus **unidades de traducción**.

### Páginas incompletas

Si al menos una unidad dentro del **alcance de la exportación** (Export Scope) sigue **pendiente** (Pending), la exportación se detiene (salvo una exportación Markdown con **Traducción omitida**, que no necesita las **traducciones**) y ofrece tres opciones:

- **Exportar lo traducido**: exporta ahora. Las unidades **pendientes**, **fallidas** (Failed) y **sin traducir** (Untranslated) se exportan como su **original**.
- **Esperar a que termine la traducción**: tras confirmar, un **desplazamiento de finalización** recorre la página para que Read Frog la traduzca, y la exportación se ejecuta al terminar. El desplazamiento acaba cuando se ha llegado al final de la página y no queda nada **pendiente**, se detiene como mucho a los 60 segundos y devuelve la página a tu posición de desplazamiento. Si se agota el tiempo, la ventana emergente dice cuántas unidades siguen **pendientes** y ofrece **Exportar de todos modos** o **Cancelar**.
- **Cancelar**.

Desplazarse es lo único que la extensión hace en la página.

### Atajos de teclado

| Comando | Atajo predeterminado |
| --- | --- |
| Exportar Markdown | `Alt+Shift+E` |
| Exportar PDF | ninguno; asigna el tuyo |

Cambia o asigna atajos en `chrome://extensions/shortcuts`. Un atajo abre la ventana emergente y ejecuta allí la exportación, así que ves los mismos mensajes y las mismas opciones de **página incompleta** (Incomplete Page) que al hacer clic.

### Ajustes

Abre los ajustes desde la página de **Detalles** de la extensión en `chrome://extensions` (**Opciones de extensiones**) o haciendo clic derecho en el botón de la barra de herramientas y eligiendo **Opciones**. Los cambios se guardan al hacerlos y se sincronizan entre tus navegadores mediante el almacenamiento sincronizado de Chrome.

| Ajuste | Predeterminado | Significado |
| --- | --- | --- |
| Nombre de la bóveda de Obsidian | vacío | La bóveda donde se crean las notas. Déjalo vacío para descargar archivos Markdown en su lugar. |
| Carpeta de la bóveda | vacío (raíz de la bóveda) | La carpeta donde se crea la nota. |
| Disposición | **Original citado** | Cómo ordena el Markdown el **original** y la **traducción**. También se puede elegir en la ventana emergente. |
| Alcance de la exportación | **Solo el artículo principal** (Article Scope) | **Solo el artículo principal** o **Página completa** (Whole-page Scope). |

**Alcance de la exportación**: **Solo el artículo principal** usa Mozilla Readability para encontrar el artículo principal y deja fuera la navegación, las barras laterales y los comentarios. Si no se detecta ningún artículo, se exporta toda la página. Cambia a **Página completa** cuando la detección elija la zona equivocada.

**Disposición** (solo Markdown):

- **Original citado** (Original Quoted): cada **original** como cita en bloque, seguido de su **traducción**.
- **Original omitido** (Original Omitted): solo la **traducción**.
- **Original plegado** (Original Folded): la **traducción**, seguida del **original** en un callout `[!quote]-` de Obsidian contraído.
- **Traducción omitida**: solo el **original**.

### Destinos

**Obsidian** (cuando hay un nombre de bóveda): la nota se escribe en tu portapapeles y luego un enlace `obsidian://new` pide a Obsidian que la cree desde el portapapeles en la bóveda y carpeta configuradas. El contenido de tu portapapeles se sustituye por la nota, y la ventana emergente te lo avisa. Exportar la misma página otra vez crea otra nota en lugar de sobrescribir la primera. Si Obsidian no se abre, la nota sigue en el portapapeles para que la pegues a mano.

**Descarga Markdown** (cuando no hay bóveda): la nota se guarda mediante las descargas del navegador.

**PDF**: el **documento** se abre en una página de impresión con una disposición bilingüe fija (cada **original** en letra gris más pequeña encima de su **traducción**; solo **traducciones** en **modo solo traducción**), con fuentes para chino, japonés y coreano. La página de impresión espera hasta 10 segundos a las imágenes y luego abre el diálogo de impresión del navegador; elige allí **Guardar como PDF**. El ajuste de **disposición** no se aplica al PDF; el **alcance de la exportación** sí.

### Qué contiene el Markdown

- Frontmatter con `title`, `original_title` (cuando existe), `source`, `saved` (fecha local, `YYYY-MM-DD`) y `tags: [readfrog, translation]`. Con **Traducción omitida**, `title` es el título original, no hay `original_title` y las etiquetas son `[readfrog]`.
- El encabezado superior de la página se convierte en el título de la nota, usando su **traducción** (su **original** con **Traducción omitida**); los demás encabezados suben un nivel. Si la página no tiene encabezado, se usa el título de la pestaña.
- El nombre del archivo es `YYYY-MM-DD <título>`, sin los caracteres que Obsidian no permite y con un máximo de 120 caracteres.
- Los encabezados y los elementos de lista muestran solo la **traducción** en todas las **disposiciones** salvo **Traducción omitida**, donde muestran solo el **original**. Las celdas de tabla muestran la **traducción**, un salto de línea y luego el **original** (solo la **traducción** con **Original omitido**, solo el **original** con **Traducción omitida**).
- Se conservan las listas ordenadas y anidadas, las citas en bloque, los bloques de código (sin cambios), las tablas y las imágenes (enlazadas a su dirección original).
- Un **original** conserva sus enlaces y su formato en línea.
- Una unidad sin **traducción** (**sin traducir**, **pendiente** o **fallida**) aparece como su **original**.
- Se eliminan los pasajes duplicados y vacíos, así como los elementos de interfaz propios de Read Frog, sus indicadores de carga y sus avisos de error.
- Se incluye el contenido dentro de shadow roots abiertos.

## Limitaciones conocidas

- **Las actualizaciones de Read Frog pueden romper la extracción.** La extensión depende de nombres de clases y atributos internos de Read Frog. Una versión de Read Frog puede cambiarlos sin aviso; entonces la ventana emergente indica que no se encontró ninguna traducción y enlaza al gestor de incidencias.
- **No hay original en el modo solo traducción.** Read Frog sustituye el texto de la página y guarda el **original** solo en su propia memoria, así que la exportación contiene solo **traducciones**, y **Traducción omitida** no puede exportar la página.
- **Las traducciones no tienen enlaces ni formato.** En **modo bilingüe**, una **traducción** es texto plano. Los enlaces y el énfasis solo se conservan en el **original**, y se pierden con **Original omitido**.
- **No se leen los iframes.** El contenido dentro de iframes no se exporta.
- **No se adivinan las unidades sin traducir.** Una unidad a la que Read Frog aún no ha llegado se ve igual que una que decidió omitir; ambas se exportan como su **original**, y solo las unidades **pendientes** convierten una página en **página incompleta**.
- **A veces Obsidian necesita un clic más.** Cuando una exportación a Obsidian se inició con un atajo de teclado o se ejecutó después de un **desplazamiento de finalización**, Chrome bloquea la apertura de Obsidian si no hay un clic reciente en la ventana emergente. La nota ya está en el portapapeles; haz clic en **Abrir en Obsidian** en la ventana emergente para crearla.
- **Un atajo no hace nada cuando la ventana emergente no puede abrirse.** Los atajos funcionan abriendo la ventana emergente. Donde Chrome no puede abrirla (por ejemplo, en pantalla completa), pulsar el atajo no hace nada; usa el botón de la barra de herramientas.
- **El desplazamiento de finalización espera a toda la página.** Mientras se desplaza, el recuento de unidades **pendientes** abarca toda la página, no solo el **alcance de la exportación**, así que puede esperar a (y su mensaje de tiempo agotado puede contar) unidades que la exportación dejará fuera.
- **Las imágenes se enlazan, no se guardan.** Las imágenes se referencian por su dirección original y no se descargan en la bóveda.
- **El PDF pasa por el diálogo de impresión.** No hay un archivo PDF directo; lo produce la opción **Guardar como PDF** del diálogo de impresión.
- **Por ahora solo Chrome.** No se ofrece una versión para Firefox, aunque nada en el diseño lo impide.
- **No hay subtítulos de vídeo.** No se exportan los subtítulos traducidos por Read Frog.

## Para colaboradores

```sh
pnpm install
pnpm dev        # ejecuta la extensión en un navegador de desarrollo con recarga
pnpm compile    # comprobación de tipos
pnpm test       # pruebas unitarias de Vitest con fixtures HTML del marcado de Read Frog
pnpm test:e2e   # compila la extensión e2e y ejecuta las pruebas de Playwright
pnpm build      # compilación de producción y zip en .output/
```

El [workflow de Release](../.github/workflows/release.yml) ejecuta `compile`, `test`, `test:e2e` y `build` en cada pull request. En cada push a `main` también publica una GitHub Release. `package.json` fija la versión mayor y menor; cada release toma el siguiente número de parche tras la última etiqueta de esa serie, así que a `0.1.0` le siguen `v0.1.1`, `v0.1.2`, etc. Para empezar una serie nueva, cambia `version` en `package.json`, por ejemplo a `0.2.0`. Las notas de la release enumeran los PR fusionados y los commits desde la release anterior.

Solo la compilación e2e añade un permiso de host `http://localhost/*`, porque Playwright no puede conceder `activeTab` haciendo clic en el botón de la barra de herramientas. La versión publicada no tiene permisos de host.

### Compatibilidad con Read Frog

Todos los nombres de clases y atributos de Read Frog de los que depende la extensión están en un solo módulo, [`src/read-frog/selectors.ts`](../src/read-frog/selectors.ts), verificado con **Read Frog 1.66.0** (`READ_FROG_VERIFIED_VERSION`). Cuando una versión de Read Frog rompa la extracción, ese módulo es el lugar donde arreglarlo; actualiza la versión verificada allí y en el README en inglés.

El vocabulario está en [GLOSSARY.md](../GLOSSARY.md) y las decisiones en [docs/adr/](../docs/adr/).

### Traducciones del README

El README en inglés es el de referencia. Las traducciones de [`readmes/`](./) son automáticas (salvo la de chino tradicional) y usan en cada idioma los nombres de botones, ajustes y **disposiciones** de la interfaz. Cuando cambies el README en inglés, actualiza todas las traducciones en el mismo pull request; `pnpm test` falla cuando los encabezados o los enlaces de idioma de una traducción ya no coinciden con el README en inglés.

### Traducciones de la interfaz

Los textos de la interfaz están en `public/_locales/<locale>/messages.json`. El idioma sigue al de tu navegador, con el inglés como respaldo. Las traducciones a idiomas que el mantenedor no puede revisar son automáticas, así que la redacción puede no ser exacta. Si eres hablante nativo, las correcciones son bienvenidas: abre una issue o un pull request sobre el `messages.json` de tu idioma.

## Licencia

Read Frog Exporter es software libre, publicado bajo la [GNU General Public License v3.0](../LICENSE) (GPL-3.0), la misma licencia que Read Frog. No incluye código de Read Frog. Usa [Mozilla Readability](https://github.com/mozilla/readability) (Apache-2.0) y [Turndown](https://github.com/mixmark-io/turndown) (MIT).
