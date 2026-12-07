# Integrate with Read Frog only by reading its DOM, never writing to the page

**Read Frog** (checked at 1.66.0) offers no export feature and no interface another extension can call: no `externally_connectable`, no external messaging, no public events. Its on-page output is therefore the only place its **Translations** can be read, so we locate **Translation Units** by the classes and attributes it writes, and we keep every one of those names in a single selectors module because they are internal to Read Frog and can change in any release.

We never modify the host page. Read Frog watches the page for changes and treats edits to its translation wrappers as tampering, retranslating them, so markers, temporary elements, or any other write could trigger extra translation requests that cost the user money. Anything we need to annotate is annotated on a detached copy of the document.

## Considered Options

- **Copy or fork Read Frog's code to hook into its translation pipeline**: rejected. It would make this a second translator rather than an exporter, and tie us to its internals far more tightly than its DOM output does.
- **Intercept its translation network requests**: rejected. It needs broad host permissions, differs per translation provider, and misses cached translations.
- **Wait for an upstream export feature**: the request (mengxi-ream/read-frog#1231) has been on hold since March 2026.

## Consequences

- A Read Frog release can break extraction without warning. When a page shows Read Frog's traces but no **Translation Unit** is found, we tell the user it is probably a Read Frog update rather than "no translation found".
- In **Translation-only Mode** the **Original** exists only in Read Frog's own memory, so it can never be exported.
