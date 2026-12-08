# Read Frog Exporter

**English** · [简体中文](readmes/README.zh-CN.md) · [繁體中文](readmes/README.zh-TW.md) · [日本語](readmes/README.ja.md) · [한국어](readmes/README.ko.md) · [Español](readmes/README.es.md) · [Русский](readmes/README.ru.md) · [Türkçe](readmes/README.tr.md) · [Tiếng Việt](readmes/README.vi.md)

A browser extension that saves a web page translated by [Read Frog](https://github.com/mengxi-ream/read-frog) as a clean document: a Markdown note in your Obsidian vault, a Markdown download, or a PDF.

It does not translate anything. When you trigger an **Export**, it reads the **Translation Units** Read Frog has already placed on the page, builds a **Document** from them (title, headings, paragraphs, lists, quotes, code, tables, images), and sends it to a **Destination**.

> **Unofficial project.** Read Frog Exporter is not affiliated with, endorsed by, or maintained by Read Frog or its authors. Read Frog has no export feature or extension interface ([mengxi-ream/read-frog#1231](https://github.com/mengxi-ream/read-frog/issues/1231)), so this extension reads Read Frog's output from the page and never writes to the page ([ADR 0001](docs/adr/0001-read-only-dom-integration-with-read-frog.md)).

Terms in **bold** are defined in [GLOSSARY.md](GLOSSARY.md).

## Install (developer mode)

The extension is not published to any extension store. Chrome (or another Chromium browser) is the supported browser.

Every merge to `main` publishes a ready-to-install zip on the [Releases](https://github.com/yysu-org/read-frog-export/releases) page. Download `read-frog-export-<version>-chrome.zip` from the latest release, unzip it, and follow steps 2–4 below, choosing the unzipped folder. To build it yourself instead:

1. Install [Node.js](https://nodejs.org/) and [pnpm](https://pnpm.io/), then build:

   ```sh
   pnpm install
   pnpm build
   ```

   This writes the unpacked extension to `.output/chrome-mv3/` and a zip to `.output/read-frog-export-<version>-chrome.zip`.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and choose the `.output/chrome-mv3` folder.
4. Optionally pin Read Frog Exporter to the toolbar.

The extension asks only for `activeTab`, `scripting`, `storage`, `clipboardWrite`, and `downloads`. It has no host permissions: it reads a page only when you click its toolbar button or press one of its shortcuts on that tab.

## Usage

Translate a page with Read Frog first, in **Bilingual Mode** or **Translation-only Mode**, then export it.

### Popup

Click the toolbar button to open the popup:

- **Layout** chooses how the Markdown arranges **Original** and **Translation** (see [Settings](#settings)). The choice is saved to the same setting as on the settings page.
- **Save to Obsidian** (when a vault name is set) or **Download Markdown** (when it is not) exports the page as Markdown.
- **Export PDF** opens a print page and the browser's print dialog.
- **Translate the whole page, then export** runs a **Completion Scroll** and then the Markdown export. It always asks first, because making Read Frog translate the rest of the page may use your paid translation quota.

After an export the popup reports how many **Translation Units** were **Translated** out of the total found. In **Translation-only Mode** it also says the **Original** is unavailable. Under **Translation Omitted** it only says the Markdown contains the original text.

When nothing can be exported, no file is produced and the popup says why:

- the page has no **Translation** ("Translate the page with Read Frog first");
- the page shows Read Frog's traces but no **Translation Unit** can be found. This usually means a Read Frog update changed its markup; the message links to the [issue tracker](https://github.com/yysu-org/read-frog-export/issues) so you can report it;
- under **Translation Omitted**, Read Frog's **Translation-only Mode** has replaced at least one **Original** on the page ("switch Read Frog to Bilingual Mode"). Nothing is exported, not even the units whose **Original** is still there.

Under **Translation Omitted** a page with no **Translation** yet can still be exported, as long as its **Translation Units** can be found.

### Incomplete Pages

If at least one unit inside the **Export Scope** is still **Pending**, the export stops (except for a Markdown export under **Translation Omitted**, which does not need the **Translations**) and offers three choices:

- **Export what is translated**: export now. **Pending**, **Failed**, and **Untranslated** units are exported as their **Original**.
- **Wait for translation to finish**: confirm, then a **Completion Scroll** scrolls through the page so Read Frog translates it, and the export runs when it finishes. The scroll ends when the bottom of the page has been reached and nothing is **Pending**, stops after 60 seconds at most, and returns the page to your scroll position. If it times out, the popup says how many units are still **Pending** and offers **Export anyway** or **Cancel**.
- **Cancel**.

Scrolling is the only thing the extension does to the page.

### Keyboard shortcuts

| Command | Default shortcut |
| --- | --- |
| Export Markdown | `Alt+Shift+E` |
| Export PDF | none; assign your own |

Change or assign shortcuts at `chrome://extensions/shortcuts`. A shortcut opens the popup and runs the export there, so you see the same messages and the same **Incomplete Page** choices as when you click.

### Settings

Open the settings from the extension's **Details** page in `chrome://extensions` (**Extension options**) or by right-clicking the toolbar button and choosing **Options**. Changes are saved as you make them and synced across your browsers through Chrome's synced storage.

| Setting | Default | Meaning |
| --- | --- | --- |
| Obsidian vault name | empty | The vault to create notes in. Leave empty to download Markdown files instead. |
| Folder in the vault | empty (vault root) | The folder the note is created in. |
| Layout | **Original Quoted** | How the Markdown arranges **Original** and **Translation**. Also selectable in the popup. |
| Export Scope | Main article only (**Article Scope**) | **Article Scope** or **Whole-page Scope**. |

**Export Scope**: **Article Scope** uses Mozilla Readability to find the main article and leaves out navigation, sidebars, and comments. When no article can be detected, the export covers the whole page. Switch to **Whole-page Scope** when article detection picks the wrong region.

**Layout** (Markdown only):

- **Original Quoted**: each **Original** as a block quote, followed by its **Translation**.
- **Original Omitted**: only the **Translation**.
- **Original Folded**: the **Translation**, followed by the **Original** in a collapsed Obsidian `[!quote]-` callout.
- **Translation Omitted**: only the **Original**.

### Destinations

**Obsidian** (when a vault name is set): the note is written to your clipboard, then an `obsidian://new` link asks Obsidian to create it from the clipboard in the configured vault and folder. Your clipboard is replaced with the note, and the popup tells you so. Exporting the same page again creates another note rather than overwriting the first. If Obsidian fails to open, the note is still on the clipboard so you can paste it by hand.

**Markdown download** (when no vault is set): the note is saved through the browser's downloads.

**PDF**: the **Document** opens in a print page with a fixed bilingual layout (each **Original** in smaller grey type above its **Translation**; **Translations** alone in **Translation-only Mode**), with fonts for Chinese, Japanese, and Korean. The print page waits up to 10 seconds for images, then opens the browser's print dialog; choose **Save as PDF** there. The **Layout** setting does not apply to PDF; the **Export Scope** does.

### What the Markdown contains

- Frontmatter with `title`, `original_title` (when available), `source`, `saved` (local date, `YYYY-MM-DD`), and `tags: [readfrog, translation]`. Under **Translation Omitted**, `title` is the original title, there is no `original_title`, and the tags are `[readfrog]`.
- The page's top heading becomes the note title, using its **Translation** (its **Original** under **Translation Omitted**); the other headings move up one level. If the page has no heading, the page's tab title is used.
- The file name is `YYYY-MM-DD <title>`, with characters Obsidian does not allow removed, capped at 120 characters.
- Headings and list items show only the **Translation**, in every **Layout** except **Translation Omitted**, where they show only the **Original**. Table cells show the **Translation**, a line break, then the **Original** (the **Translation** only under **Original Omitted**, the **Original** only under **Translation Omitted**).
- Ordered and nested lists, block quotes, code blocks (unchanged), tables, and images (linked by their original address) are kept.
- An **Original** keeps its links and inline formatting.
- A unit without a **Translation** (**Untranslated**, **Pending**, or **Failed**) appears as its **Original**.
- Duplicate and empty passages are removed, as are Read Frog's own interface elements, spinners, and error widgets.
- Content inside open shadow roots is included.

## Known limitations

- **Read Frog updates can break extraction.** The extension depends on class and attribute names internal to Read Frog. A Read Frog release can rename them without notice; the popup then reports that no translation could be found and links to the issue tracker.
- **No Original in Translation-only Mode.** Read Frog replaces the text on the page and keeps the **Original** only in its own memory, so the export contains only **Translations**, and **Translation Omitted** cannot export the page.
- **Translations have no links or formatting.** In **Bilingual Mode** a **Translation** is plain text. Links and emphasis are kept only in the **Original**, and are lost under **Original Omitted**.
- **Iframes are not read.** Content inside iframes is not exported.
- **Untranslated units are not guessed at.** A unit Read Frog has not reached yet looks the same as one it chose to skip; both are exported as their **Original**, and only **Pending** units make a page an **Incomplete Page**.
- **Obsidian sometimes needs one more click.** When an Obsidian export was started by a keyboard shortcut, or ran after a **Completion Scroll**, Chrome blocks opening Obsidian without a recent click in the popup. The note is already on your clipboard; click **Open in Obsidian** in the popup to create it.
- **A shortcut does nothing when the popup cannot open.** Shortcuts work by opening the popup. Where Chrome cannot open it (for example in fullscreen), pressing the shortcut does nothing; use the toolbar button instead.
- **The Completion Scroll waits for the whole page.** While scrolling, the **Pending** count covers the whole page, not just the **Export Scope**, so the scroll can wait for (and its timeout message can count) units the export will leave out.
- **Images are linked, not saved.** Images are referenced by their original address and are not downloaded into the vault.
- **PDF goes through the print dialog.** There is no direct PDF file; the print dialog's **Save as PDF** produces it.
- **Chrome only for now.** A Firefox build is not provided, though nothing in the design rules one out.
- **No video subtitles.** Read Frog's translated subtitles are not exported.

## For contributors

```sh
pnpm install
pnpm dev        # run the extension in a development browser with reload
pnpm compile    # type-check
pnpm test       # Vitest unit tests against HTML fixtures of Read Frog's markup
pnpm test:e2e   # build the e2e extension and run the Playwright tests
pnpm build      # production build and zip in .output/
```

The [Release workflow](.github/workflows/release.yml) runs `compile`, `test`, `test:e2e` and `build` on every pull request. On every push to `main` it also publishes a GitHub Release. `package.json` sets the major and minor version; each release takes the next patch number after the latest tag in that series, so `0.1.0` is followed by `v0.1.1`, `v0.1.2`, and so on. To start a new series, change `version` in `package.json`, for example to `0.2.0`. The release notes list the merged PRs and the commits since the previous release.

The e2e build alone adds a `http://localhost/*` host permission, because Playwright cannot grant `activeTab` by clicking the toolbar button. The released build has no host permissions.

### Read Frog compatibility

Every Read Frog class and attribute name the extension depends on lives in one module, [`src/read-frog/selectors.ts`](src/read-frog/selectors.ts), verified against **Read Frog 1.66.0** (`READ_FROG_VERIFIED_VERSION`). When a Read Frog release breaks extraction, that module is the place to fix it; update the verified version there and in this README.

Vocabulary is in [GLOSSARY.md](GLOSSARY.md) and decisions are in [docs/adr/](docs/adr/).

### README translations

The English README is the authoritative one. The translations in [`readmes/`](readmes/) are machine-translated (except Traditional Chinese) and use the interface's names for buttons, settings and **Layouts** in each language. When you change this README, update every translation in the same pull request; `pnpm test` fails when a translation's headings or language links no longer match the English README.

### Interface translations

Interface strings are in `public/_locales/<locale>/messages.json`. The language follows your browser's language, with English as the fallback. Translations in languages the maintainer cannot review are machine-translated, so wording may be off. If you are a native speaker, corrections are welcome: open an issue or a pull request against your language's `messages.json`.

## Licence

Read Frog Exporter is free software, licensed under the [GNU General Public License v3.0](LICENSE) (GPL-3.0), the same licence as Read Frog. It includes no Read Frog code. It uses [Mozilla Readability](https://github.com/mozilla/readability) (Apache-2.0) and [Turndown](https://github.com/mixmark-io/turndown) (MIT).
