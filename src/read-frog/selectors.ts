// Every Read Frog class and attribute name this extension depends on.
// Verified against Read Frog 1.66.0. Read Frog offers no stable interface
// (ADR 0001), so a Read Frog release that renames any of these is fixed here.

export const READ_FROG_VERIFIED_VERSION = "1.66.0"

export const TRANSLATION_WRAPPER = ".read-frog-translated-content-wrapper"
export const TRANSLATION_CONTENT =
  ".read-frog-translated-block-content, .read-frog-translated-inline-content"

// Put on the element whose own text nodes Read Frog swapped for the translation
// in Translation-only Mode; no wrapper remains after a successful swap.
export const TRANSLATION_ONLY_MARKER = "[data-read-frog-translation-only]"

// In Translation-only Mode, when the translation cannot be swapped into the
// page's own text nodes, Read Frog keeps a wrapper with this mode holding the
// translated markup and removes the originals.
export const TRANSLATION_ONLY_WRAPPER = '[data-read-frog-translation-mode="translationOnly"]'

// Read Frog's per-unit loading and error UI, placed inside a translation wrapper.
export const SPINNER = ".read-frog-spinner"
export const ERROR_CONTAINER = ".read-frog-translation-error-container"

// Put on every element Read Frog chose to translate, whether or not a
// translation exists yet. Only used to find Untranslated units, never to
// decide that a unit is translated.
export const PARAGRAPH = "[data-read-frog-paragraph]"

// Labels Read Frog's page walker leaves on page content it visits, whether or
// not anything was translated. Never evidence of a Translation (ADR 0001); only
// used to tell a page Read Frog has worked on from one it has not.
export const TRACES = [
  "[data-read-frog-walked]",
  "[data-read-frog-block-node]",
  "[data-read-frog-inline-node]",
  "[data-read-frog-translation-mode]",
].join(", ")

// Hosts of Read Frog's own interface (toolbars, popovers, floating button,
// annotation layers, error widgets), plus its spinners. Their content is never
// page content.
export const READ_FROG_UI = [
  SPINNER,
  ERROR_CONTAINER,
  ".read-frog-react-shadow-host",
  "[data-read-frog-overlay-host]",
  "[data-read-frog-select-all-protected]",
  "[data-read-frog-annotation-layer]",
].join(", ")
