# Read Frog Exporter

[English](../README.md) · [简体中文](README.zh-CN.md) · **繁體中文** · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Русский](README.ru.md) · [Türkçe](README.tr.md) · [Tiếng Việt](README.vi.md)

一個瀏覽器擴充功能，把 [Read Frog](https://github.com/mengxi-ream/read-frog) 翻譯好的網頁存成乾淨的文件：Obsidian 儲存庫裡的 Markdown 筆記、下載的 Markdown 檔，或 PDF。

它本身不翻譯任何東西。你按下**匯出**（Export）時，它會讀取 Read Frog 已經放在頁面上的**翻譯單元**（Translation Unit），組成一份**文件**（Document，包含標題、小標、段落、清單、引用、程式碼、表格和圖片），再送到你選的**目的地**（Destination）。

> **非官方專案。** Read Frog Exporter 與 Read Frog 及其作者沒有任何關係，也沒有得到他們的認可或維護。Read Frog 沒有匯出功能，也沒有提供給其他擴充功能的介面（[mengxi-ream/read-frog#1231](https://github.com/mengxi-ream/read-frog/issues/1231)），所以這個擴充功能是從頁面上讀取 Read Frog 的結果，而且絕不寫入頁面（[ADR 0001](../docs/adr/0001-read-only-dom-integration-with-read-frog.md)）。

**粗體**的用語定義在 [GLOSSARY.md](../GLOSSARY.md)（英文）。

## 安裝（開發人員模式）

這個擴充功能沒有上架到任何擴充功能商店。支援的瀏覽器是 Chrome（或其他 Chromium 瀏覽器）。

每次合併到 `main`，[Releases](https://github.com/yysu-org/read-frog-export/releases) 頁面都會發佈一個可以直接安裝的 zip。從最新的 release 下載 `read-frog-export-<version>-chrome.zip`，解壓縮後照下面第 2 到 4 步操作，選擇解壓縮出來的資料夾即可。如果要自己建置：

1. 安裝 [Node.js](https://nodejs.org/) 和 [pnpm](https://pnpm.io/)，然後建置：

   ```sh
   pnpm install
   pnpm build
   ```

   這會把未封裝的擴充功能寫到 `.output/chrome-mv3/`，並在 `.output/read-frog-export-<version>-chrome.zip` 產生 zip 檔。
2. 開啟 `chrome://extensions`，打開**開發人員模式**。
3. 按**載入未封裝項目**，選擇 `.output/chrome-mv3` 資料夾。
4. 需要的話，把 Read Frog Exporter 釘選到工具列。

這個擴充功能只要求 `activeTab`、`scripting`、`storage`、`clipboardWrite` 和 `downloads` 權限，沒有任何網站存取權限：只有在你按下工具列按鈕，或在那個分頁上按它的快捷鍵時，它才會讀取頁面。

## 使用方式

先用 Read Frog 翻譯頁面，**雙語模式**（Bilingual Mode）或**純譯文模式**（Translation-only Mode）都可以，然後再匯出。

### Popup

按工具列按鈕打開 popup：

- **版面**（Layout）決定 Markdown 怎麼排列**原文**（Original）和**譯文**（Translation），請見[設定](#設定)。這裡選的會存到跟設定頁同一個設定。
- **儲存到 Obsidian**（有設定儲存庫名稱時）或**下載 Markdown**（沒有設定時）會把頁面匯出成 Markdown。
- **匯出 PDF** 會開啟列印頁和瀏覽器的列印對話框。
- **翻譯整頁後再匯出** 會先執行**等待翻譯完成**（Completion Scroll），再匯出 Markdown。它一定會先問你，因為讓 Read Frog 翻譯頁面的其餘部分，可能會用到你付費的翻譯額度。

匯出後，popup 會顯示找到的**翻譯單元**中有幾個已經**翻譯完成**（Translated）。在**純譯文模式**下，它還會說明拿不到**原文**。選**只要原文**（Translation Omitted）時，它只會說明 Markdown 裡是原文。

沒有東西可以匯出時，不會產生任何檔案，popup 會說明原因：

- 頁面上沒有任何**譯文**（「請先用 Read Frog 翻譯頁面」）；
- 頁面上有 Read Frog 的痕跡，但找不到任何**翻譯單元**。這通常是 Read Frog 更新後改了它的標記；訊息裡有[問題回報](https://github.com/yysu-org/read-frog-export/issues)的連結，方便你回報；
- 選**只要原文**時，Read Frog 的**純譯文模式**已經取代了頁面上至少一段**原文**（「請把 Read Frog 切換成雙語模式」）。這時整份都不會匯出，連原文還在的單元也不匯出。

選**只要原文**時，就算頁面上還沒有任何**譯文**，只要找得到**翻譯單元**，還是可以匯出。

### 未翻譯完成的頁面

只要**匯出範圍**（Export Scope）內還有一個單元是**翻譯中**（Pending），匯出就會停下來（選**只要原文**的 Markdown 匯出除外，因為它用不到**譯文**），並給你三個選擇：

- **匯出已翻譯的部分**：現在就匯出。**翻譯中**、**翻譯失敗**（Failed）和**未翻譯**（Untranslated）的單元會以**原文**匯出。
- **等待翻譯完成**：確認後，**等待翻譯完成**會捲動整個頁面讓 Read Frog 翻譯，捲完就匯出。捲到頁面底部而且沒有任何**翻譯中**的單元時就會結束，最多 60 秒就會停止，並把頁面捲回你原本的位置。如果超過時間，popup 會顯示還有幾個單元在**翻譯中**，讓你選**仍要匯出**或**取消**。
- **取消**。

捲動是這個擴充功能對頁面做的唯一一件事。

### 鍵盤快捷鍵

| 指令 | 預設快捷鍵 |
| --- | --- |
| 匯出 Markdown | `Alt+Shift+E` |
| 匯出 PDF | 沒有，請自行指定 |

在 `chrome://extensions/shortcuts` 修改或指定快捷鍵。快捷鍵會打開 popup 並在那裡執行匯出，所以你看到的訊息和**未翻譯完成**（Incomplete Page）的選項，都跟用滑鼠點的時候一樣。

### 設定

從 `chrome://extensions` 裡這個擴充功能的**詳細資料**頁（**擴充功能選項**），或在工具列按鈕上按右鍵選**選項**，就能打開設定。修改會立刻儲存，並透過 Chrome 的同步儲存空間同步到你的其他瀏覽器。

| 設定 | 預設值 | 說明 |
| --- | --- | --- |
| Obsidian 儲存庫名稱 | 空白 | 要建立筆記的儲存庫。留空則改為下載 Markdown 檔案。 |
| 儲存庫中的資料夾 | 空白（儲存庫根目錄） | 建立筆記的資料夾。 |
| 版面 | **引用原文** | Markdown 怎麼排列**原文**和**譯文**。popup 裡也可以選。 |
| 匯出範圍 | **只匯出正文**（Article Scope） | **只匯出正文**或**整頁**（Whole-page Scope）。 |

**匯出範圍**：**只匯出正文**會用 Mozilla Readability 找出主要文章，略過導覽列、側邊欄和留言。偵測不到文章時，會匯出整個頁面。如果文章偵測選錯了區域，請改成**整頁**。

**版面**（只適用於 Markdown）：

- **引用原文**（Original Quoted）：每段**原文**用引用區塊呈現，後面接它的**譯文**。
- **只要譯文**（Original Omitted）：只有**譯文**。
- **摺疊原文**（Original Folded）：**譯文**後面接一個收合的 Obsidian `[!quote]-` callout，裡面是**原文**。
- **只要原文**：只有**原文**。

### 目的地

**Obsidian**（有設定儲存庫名稱時）：筆記會先寫到剪貼簿，然後用 `obsidian://new` 連結請 Obsidian 從剪貼簿，在設定的儲存庫和資料夾裡建立筆記。你的剪貼簿內容會被換成這份筆記，popup 也會告訴你。同一個頁面再匯出一次，會建立另一份筆記，不會覆蓋第一份。如果 Obsidian 沒有打開，筆記還在剪貼簿裡，你可以自己貼上。

**下載 Markdown**（沒有設定儲存庫時）：筆記會透過瀏覽器的下載功能存起來。

**PDF**：**文件**會在列印頁中以固定的雙語版面開啟（每段**原文**用較小的灰色字放在**譯文**上方；**純譯文模式**下只有**譯文**），並附有中文、日文和韓文字型。列印頁最多等 10 秒讓圖片載入，然後開啟瀏覽器的列印對話框，在那裡選**另存為 PDF**。**版面**設定不適用於 PDF，**匯出範圍**則適用。

### Markdown 的內容

- frontmatter 包含 `title`、`original_title`（有的話）、`source`、`saved`（當地日期，`YYYY-MM-DD`）和 `tags: [readfrog, translation]`。選**只要原文**時，`title` 是原文標題，沒有 `original_title`，tags 是 `[readfrog]`。
- 頁面最上層的標題會成為筆記標題，使用它的**譯文**（選**只要原文**時用**原文**）；其他標題各升一級。頁面沒有標題時，使用分頁標題。
- 檔名是 `YYYY-MM-DD <標題>`，去掉 Obsidian 不允許的字元，最長 120 個字元。
- 標題和清單項目只顯示**譯文**，所有**版面**都一樣，只有**只要原文**例外，只顯示**原文**。表格儲存格顯示**譯文**、換行，再接**原文**（**只要譯文**時只有**譯文**，**只要原文**時只有**原文**）。
- 保留有序清單和巢狀清單、引用區塊、程式碼區塊（原樣保留）、表格和圖片（連結到圖片原本的網址）。
- **原文**會保留連結和行內格式。
- 沒有**譯文**的單元（**未翻譯**、**翻譯中**或**翻譯失敗**）會以**原文**呈現。
- 重複和空白的段落會被移除，Read Frog 自己的介面元素、載入動畫和錯誤元件也會被移除。
- 開放的 shadow root 裡的內容也會匯出。

## 已知限制

- **Read Frog 更新可能讓擷取失效。** 這個擴充功能依賴 Read Frog 內部使用的 class 和屬性名稱。Read Frog 的新版本可能會不經通知就改名；這時 popup 會說找不到譯文，並附上問題回報的連結。
- **純譯文模式下沒有原文。** Read Frog 會取代頁面上的文字，**原文**只留在它自己的記憶體裡，所以匯出內容只有**譯文**，**只要原文**也無法匯出這種頁面。
- **譯文沒有連結和格式。** 在**雙語模式**下，**譯文**是純文字。連結和強調只保留在**原文**裡，選**只要譯文**時會遺失。
- **不讀取 iframe。** iframe 裡的內容不會被匯出。
- **不猜測未翻譯的單元。** Read Frog 還沒處理到的單元，看起來跟它決定跳過的單元一樣；兩者都會以**原文**匯出，只有**翻譯中**的單元才會讓頁面成為**未翻譯完成**的頁面。
- **Obsidian 有時需要再按一下。** 用鍵盤快捷鍵開始的 Obsidian 匯出，或在**等待翻譯完成**之後執行的匯出，Chrome 會因為 popup 裡沒有剛按過的點擊而擋下開啟 Obsidian。筆記已經在剪貼簿裡，在 popup 裡按**在 Obsidian 中開啟**就能建立筆記。
- **popup 打不開時快捷鍵沒有作用。** 快捷鍵是靠打開 popup 運作的。在 Chrome 打不開 popup 的地方（例如全螢幕），按快捷鍵不會有任何反應；請改用工具列按鈕。
- **等待翻譯完成會等整個頁面。** 捲動時，**翻譯中**的數量算的是整個頁面，不只是**匯出範圍**，所以捲動可能會等（逾時訊息也可能算進）匯出時會略過的單元。
- **圖片只放連結，不另存。** 圖片以原本的網址引用，不會下載到儲存庫裡。
- **PDF 要透過列印對話框。** 沒有直接產生 PDF 檔的功能，要在列印對話框裡選**另存為 PDF**。
- **目前只支援 Chrome。** 沒有提供 Firefox 版本，不過設計上沒有任何限制。
- **不匯出影片字幕。** Read Frog 翻譯的字幕不會被匯出。

## 給貢獻者

```sh
pnpm install
pnpm dev        # 在開發用瀏覽器中執行擴充功能，修改後自動重新載入
pnpm compile    # 型別檢查
pnpm test       # 用 Read Frog 標記的 HTML fixture 跑 Vitest 單元測試
pnpm test:e2e   # 建置 e2e 版擴充功能並跑 Playwright 測試
pnpm build      # 正式建置，zip 輸出到 .output/
```

[Release workflow](../.github/workflows/release.yml) 會在每個 pull request 上執行 `compile`、`test`、`test:e2e` 和 `build`。每次 push 到 `main` 時，它還會發佈一個 GitHub Release。`package.json` 決定主版號和次版號；每個 release 會取同一系列最新 tag 的下一個修訂號，所以 `0.1.0` 之後是 `v0.1.1`、`v0.1.2`，依此類推。要開始新的系列，請修改 `package.json` 裡的 `version`，例如改成 `0.2.0`。release notes 會列出上一個 release 之後合併的 PR 和 commit。

只有 e2e 建置會多加 `http://localhost/*` 的網站存取權限，因為 Playwright 沒辦法用點擊工具列按鈕的方式取得 `activeTab`。正式發佈的版本沒有任何網站存取權限。

### Read Frog 相容性

擴充功能依賴的所有 Read Frog class 和屬性名稱，都集中在 [`src/read-frog/selectors.ts`](../src/read-frog/selectors.ts) 這個模組，並以 **Read Frog 1.66.0**（`READ_FROG_VERIFIED_VERSION`）驗證過。Read Frog 的新版本讓擷取失效時，就改這個模組；並更新那裡和英文 README 裡的驗證版本。

用語在 [GLOSSARY.md](../GLOSSARY.md)，決策紀錄在 [docs/adr/](../docs/adr/)。

### README 翻譯

以英文 README 為準。[`readmes/`](./) 裡的翻譯是機器翻譯（繁體中文除外），各語言的按鈕、設定和**版面**名稱都跟介面上的一致。修改英文 README 時，請在同一個 pull request 裡更新所有翻譯；翻譯的標題或語言連結跟英文 README 對不上時，`pnpm test` 會失敗。

### 介面翻譯

介面文字在 `public/_locales/<locale>/messages.json`。介面語言跟著瀏覽器語言，預設是英文。維護者無法審閱的語言是機器翻譯的，用詞可能不太對。如果你是母語人士，歡迎修正：針對你的語言的 `messages.json` 開 issue 或 pull request。

## 授權

Read Frog Exporter 是自由軟體，採用 [GNU General Public License v3.0](../LICENSE)（GPL-3.0）授權，跟 Read Frog 相同。它不包含任何 Read Frog 的程式碼。它使用了 [Mozilla Readability](https://github.com/mozilla/readability)（Apache-2.0）和 [Turndown](https://github.com/mixmark-io/turndown)（MIT）。
