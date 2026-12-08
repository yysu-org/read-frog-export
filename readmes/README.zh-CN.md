# Read Frog Exporter

[English](../README.md) · **简体中文** · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Русский](README.ru.md) · [Türkçe](README.tr.md) · [Tiếng Việt](README.vi.md)

> 本文由机器翻译，以[英文版](../README.md)为准。欢迎母语人士修正：直接对这个文件开 pull request 即可。

一个浏览器扩展，把 [Read Frog](https://github.com/mengxi-ream/read-frog) 翻译好的网页存成干净的文档：Obsidian 仓库里的 Markdown 笔记、下载的 Markdown 文件，或 PDF。

它本身不翻译任何东西。你按下**导出**（Export）时，它会读取 Read Frog 已经放在页面上的**翻译单元**（Translation Unit），组成一份**文档**（Document，包含标题、小标、段落、列表、引用、代码、表格和图片），再送到你选的**目的地**（Destination）。

> **非官方项目。** Read Frog Exporter 与 Read Frog 及其作者没有任何关系，也没有得到他们的认可或维护。Read Frog 没有导出功能，也没有提供给其他扩展的接口（[mengxi-ream/read-frog#1231](https://github.com/mengxi-ream/read-frog/issues/1231)），所以这个扩展是从页面上读取 Read Frog 的结果，而且绝不写入页面（[ADR 0001](../docs/adr/0001-read-only-dom-integration-with-read-frog.md)）。

**粗体**的用语定义在 [GLOSSARY.md](../GLOSSARY.md)（英文）。

## 安装（开发者模式）

这个扩展没有上架到任何扩展商店。支持的浏览器是 Chrome（或其他 Chromium 浏览器）。

每次合并到 `main`，[Releases](https://github.com/yysu-org/read-frog-export/releases) 页面都会发布一个可以直接安装的 zip。从最新的 release 下载 `read-frog-export-<version>-chrome.zip`，解压缩后照下面第 2 到 4 步操作，选择解压缩出来的文件夹即可。如果要自己构建：

1. 安装 [Node.js](https://nodejs.org/) 和 [pnpm](https://pnpm.io/)，然后构建：

   ```sh
   pnpm install
   pnpm build
   ```

   这会把未打包的扩展写到 `.output/chrome-mv3/`，并在 `.output/read-frog-export-<version>-chrome.zip` 产生 zip 文件。
2. 打开 `chrome://extensions`，打开**开发者模式**。
3. 按**加载未封装项目**，选择 `.output/chrome-mv3` 文件夹。
4. 需要的话，把 Read Frog Exporter 固定到工具栏。

这个扩展只要求 `activeTab`、`scripting`、`storage`、`clipboardWrite` 和 `downloads` 权限，没有任何网站访问权限：只有在你按下工具栏按钮，或在那个标签页上按它的快捷键时，它才会读取页面。

## 使用方式

先用 Read Frog 翻译页面，**双语模式**（Bilingual Mode）或**纯译文模式**（Translation-only Mode）都可以，然后再导出。

### Popup

按工具栏按钮打开 popup：

- **版面**（Layout）决定 Markdown 怎么排列**原文**（Original）和**译文**（Translation），请见[设置](#设置)。这里选的会存到跟设置页同一个设置。
- **保存到 Obsidian**（有设置仓库名称时）或**下载 Markdown**（没有设置时）会把页面导出成 Markdown。
- **导出 PDF** 会打开打印页和浏览器的打印对话框。
- **翻译整页后再导出** 会先运行**等待翻译完成**（Completion Scroll），再导出 Markdown。它一定会先问你，因为让 Read Frog 翻译页面的其余部分，可能会用到你付费的翻译额度。

导出后，popup 会显示找到的**翻译单元**中有几个已经**翻译完成**（Translated）。在**纯译文模式**下，它还会说明拿不到**原文**。选**只要原文**（Translation Omitted）时，它只会说明 Markdown 里是原文。

没有东西可以导出时，不会产生任何文件，popup 会说明原因：

- 页面上没有任何**译文**（「请先用 Read Frog 翻译页面」）；
- 页面上有 Read Frog 的痕迹，但找不到任何**翻译单元**。这通常是 Read Frog 更新后改了它的标记；消息里有[问题反馈](https://github.com/yysu-org/read-frog-export/issues)的链接，方便你回报；
- 选**只要原文**时，Read Frog 的**纯译文模式**已经取代了页面上至少一段**原文**（「请把 Read Frog 切换成双语模式」）。这时整份都不会导出，连原文还在的单元也不导出。

选**只要原文**时，就算页面上还没有任何**译文**，只要找得到**翻译单元**，还是可以导出。

### 未翻译完成的页面

只要**导出范围**（Export Scope）内还有一个单元是**翻译中**（Pending），导出就会停下来（选**只要原文**的 Markdown 导出除外，因为它用不到**译文**），并给你三个选择：

- **导出已翻译的部分**：现在就导出。**翻译中**、**翻译失败**（Failed）和**未翻译**（Untranslated）的单元会以**原文**导出。
- **等待翻译完成**：确认后，**等待翻译完成**会滚动整个页面让 Read Frog 翻译，滚完就导出。滚到页面底部而且没有任何**翻译中**的单元时就会结束，最多 60 秒就会停止，并把页面滚回你原本的位置。如果超过时间，popup 会显示还有几个单元在**翻译中**，让你选**仍然导出**或**取消**。
- **取消**。

滚动是这个扩展对页面做的唯一一件事。

### 键盘快捷键

| 指令 | 默认快捷键 |
| --- | --- |
| 导出 Markdown | `Alt+Shift+E` |
| 导出 PDF | 没有，请自行指定 |

在 `chrome://extensions/shortcuts` 修改或指定快捷键。快捷键会打开 popup 并在那里运行导出，所以你看到的消息和**未翻译完成**（Incomplete Page）的选项，都跟用鼠标点的时候一样。

### 设置

从 `chrome://extensions` 里这个扩展的**详情**页（**扩展程序选项**），或在工具栏按钮上按右键选**选项**，就能打开设置。修改会立刻保存，并通过 Chrome 的同步存储空间同步到你的其他浏览器。

| 设置 | 默认值 | 说明 |
| --- | --- | --- |
| Obsidian 仓库名称 | 空白 | 要创建笔记的仓库。留空则改为下载 Markdown 文件。 |
| 仓库中的文件夹 | 空白（仓库根目录） | 创建笔记的文件夹。 |
| 版面 | **引用原文** | Markdown 怎么排列**原文**和**译文**。popup 里也可以选。 |
| 导出范围 | **只导出正文**（Article Scope） | **只导出正文**或**整页**（Whole-page Scope）。 |

**导出范围**：**只导出正文**会用 Mozilla Readability 找出主要文章，略过导览列、侧边栏和留言。侦测不到文章时，会导出整个页面。如果文章侦测选错了区域，请改成**整页**。

**版面**（只适用于 Markdown）：

- **引用原文**（Original Quoted）：每段**原文**用引用区块呈现，后面接它的**译文**。
- **只要译文**（Original Omitted）：只有**译文**。
- **折叠原文**（Original Folded）：**译文**后面接一个收合的 Obsidian `[!quote]-` callout，里面是**原文**。
- **只要原文**：只有**原文**。

### 目的地

**Obsidian**（有设置仓库名称时）：笔记会先写到剪贴板，然后用 `obsidian://new` 链接请 Obsidian 从剪贴板，在设置的仓库和文件夹里创建笔记。你的剪贴板内容会被换成这份笔记，popup 也会告诉你。同一个页面再导出一次，会创建另一份笔记，不会覆盖第一份。如果 Obsidian 没有打开，笔记还在剪贴板里，你可以自己粘贴。

**下载 Markdown**（没有设置仓库时）：笔记会通过浏览器的下载功能存起来。

**PDF**：**文档**会在打印页中以固定的双语版面打开（每段**原文**用较小的灰色字放在**译文**上方；**纯译文模式**下只有**译文**），并附有中文、日文和韩文字体。打印页最多等 10 秒让图片加载，然后打开浏览器的打印对话框，在那里选**另存为 PDF**。**版面**设置不适用于 PDF，**导出范围**则适用。

### Markdown 的内容

- frontmatter 包含 `title`、`original_title`（有的话）、`source`、`saved`（当地日期，`YYYY-MM-DD`）和 `tags: [readfrog, translation]`。选**只要原文**时，`title` 是原文标题，没有 `original_title`，tags 是 `[readfrog]`。
- 页面最上层的标题会成为笔记标题，使用它的**译文**（选**只要原文**时用**原文**）；其他标题各升一级。页面没有标题时，使用标签页标题。
- 文件名是 `YYYY-MM-DD <标题>`，去掉 Obsidian 不允许的字符，最长 120 个字符。
- 标题和列表项目只显示**译文**，所有**版面**都一样，只有**只要原文**例外，只显示**原文**。表格保存格显示**译文**、换行，再接**原文**（**只要译文**时只有**译文**，**只要原文**时只有**原文**）。
- 保留有序列表和嵌套列表、引用区块、代码区块（原样保留）、表格和图片（链接到图片原本的网址）。
- **原文**会保留链接和行内格式。
- 没有**译文**的单元（**未翻译**、**翻译中**或**翻译失败**）会以**原文**呈现。
- 重复和空白的段落会被移除，Read Frog 自己的界面元素、加载动画和错误组件也会被移除。
- 开放的 shadow root 里的内容也会导出。

## 已知限制

- **Read Frog 更新可能让提取失效。** 这个扩展依赖 Read Frog 内部使用的 class 和属性名称。Read Frog 的新版本可能会不经通知就改名；这时 popup 会说找不到译文，并附上问题反馈的链接。
- **纯译文模式下没有原文。** Read Frog 会取代页面上的文本，**原文**只留在它自己的内存里，所以导出内容只有**译文**，**只要原文**也无法导出这种页面。
- **译文没有链接和格式。** 在**双语模式**下，**译文**是纯文本。链接和强调只保留在**原文**里，选**只要译文**时会遗失。
- **不读取 iframe。** iframe 里的内容不会被导出。
- **不猜测未翻译的单元。** Read Frog 还没处理到的单元，看起来跟它决定跳过的单元一样；两者都会以**原文**导出，只有**翻译中**的单元才会让页面成为**未翻译完成**的页面。
- **Obsidian 有时需要再按一下。** 用键盘快捷键开始的 Obsidian 导出，或在**等待翻译完成**之后运行的导出，Chrome 会因为 popup 里没有刚按过的点击而挡下打开 Obsidian。笔记已经在剪贴板里，在 popup 里按**在 Obsidian 中打开**就能创建笔记。
- **popup 打不开时快捷键没有作用。** 快捷键是靠打开 popup 运作的。在 Chrome 打不开 popup 的地方（例如全屏幕），按快捷键不会有任何反应；请改用工具栏按钮。
- **等待翻译完成会等整个页面。** 滚动时，**翻译中**的数量算的是整个页面，不只是**导出范围**，所以滚动可能会等（逾时消息也可能算进）导出时会略过的单元。
- **图片只放链接，不另存。** 图片以原本的网址引用，不会下载到仓库里。
- **PDF 要通过打印对话框。** 没有直接产生 PDF 文件的功能，要在打印对话框里选**另存为 PDF**。
- **目前只支持 Chrome。** 没有提供 Firefox 版本，不过设计上没有任何限制。
- **不导出视频字幕。** Read Frog 翻译的字幕不会被导出。

## 给贡献者

```sh
pnpm install
pnpm dev        # 在开发用浏览器中运行扩展，修改后自动重新加载
pnpm compile    # 类型检查
pnpm test       # 用 Read Frog 标记的 HTML fixture 跑 Vitest 单元测试
pnpm test:e2e   # 构建 e2e 版扩展并跑 Playwright 测试
pnpm build      # 正式构建，zip 输出到 .output/
```

[Release workflow](../.github/workflows/release.yml) 会在每个 pull request 上运行 `compile`、`test`、`test:e2e` 和 `build`。每次 push 到 `main` 时，它还会发布一个 GitHub Release。`package.json` 决定主版号和次版号；每个 release 会取同一系列最新 tag 的下一个修订号，所以 `0.1.0` 之后是 `v0.1.1`、`v0.1.2`，依此类推。要开始新的系列，请修改 `package.json` 里的 `version`，例如改成 `0.2.0`。release notes 会列出上一个 release 之后合并的 PR 和 commit。

只有 e2e 构建会多加 `http://localhost/*` 的网站访问权限，因为 Playwright 没办法用点击工具栏按钮的方式取得 `activeTab`。正式发布的版本没有任何网站访问权限。

### Read Frog 兼容性

扩展依赖的所有 Read Frog class 和属性名称，都集中在 [`src/read-frog/selectors.ts`](../src/read-frog/selectors.ts) 这个模块，并以 **Read Frog 1.66.0**（`READ_FROG_VERIFIED_VERSION`）验证过。Read Frog 的新版本让提取失效时，就改这个模块；并更新那里和英文 README 里的验证版本。

用语在 [GLOSSARY.md](../GLOSSARY.md)，决策纪录在 [docs/adr/](../docs/adr/)。

### README 翻译

以英文 README 为准。[`readmes/`](./) 里的翻译是机器翻译（繁体中文版除外），各语言的按钮、设置和**版面**名称都跟界面上的一致。修改英文 README 时，请在同一个 pull request 里更新所有翻译；翻译的标题或语言链接跟英文 README 对不上时，`pnpm test` 会失败。

### 界面翻译

界面文本在 `public/_locales/<locale>/messages.json`。界面语言跟着浏览器语言，默认是英文。维护者无法审阅的语言是机器翻译的，用词可能不太对。如果你是母语人士，欢迎修正：针对你的语言的 `messages.json` 开 issue 或 pull request。

## 授权

Read Frog Exporter 是自由软件，采用 [GNU General Public License v3.0](../LICENSE)（GPL-3.0）授权，跟 Read Frog 相同。它不包含任何 Read Frog 的代码。它使用了 [Mozilla Readability](https://github.com/mozilla/readability)（Apache-2.0）和 [Turndown](https://github.com/mixmark-io/turndown)（MIT）。
