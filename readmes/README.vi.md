# Read Frog Exporter

[English](../README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Русский](README.ru.md) · [Türkçe](README.tr.md) · **Tiếng Việt**

> Tài liệu này được dịch máy; [bản tiếng Anh](../README.md) là bản chuẩn. Rất hoan nghênh người bản ngữ sửa lỗi: hãy mở pull request trực tiếp cho tệp này.

Một tiện ích mở rộng trình duyệt lưu trang web đã được [Read Frog](https://github.com/mengxi-ream/read-frog) dịch thành một tài liệu gọn gàng: một ghi chú Markdown trong kho Obsidian của bạn, một tệp Markdown tải xuống, hoặc một tệp PDF.

Tiện ích tự nó không dịch gì cả. Khi bạn bắt đầu **xuất** (Export), nó đọc các **đơn vị dịch** (Translation Unit) mà Read Frog đã đặt trên trang, dựng từ đó một **tài liệu** (Document: tiêu đề, đề mục, đoạn văn, danh sách, trích dẫn, mã, bảng, hình ảnh) và gửi đến một **đích** (Destination).

> **Dự án không chính thức.** Read Frog Exporter không liên kết với Read Frog hay các tác giả của nó, và không được họ chứng thực hay duy trì. Read Frog không có tính năng xuất cũng không có giao diện cho tiện ích khác ([mengxi-ream/read-frog#1231](https://github.com/mengxi-ream/read-frog/issues/1231)), nên tiện ích này đọc kết quả của Read Frog từ trang và không bao giờ ghi vào trang ([ADR 0001](../docs/adr/0001-read-only-dom-integration-with-read-frog.md)).

Các thuật ngữ in **đậm** được định nghĩa trong [GLOSSARY.md](../GLOSSARY.md) (tiếng Anh).

## Cài đặt (chế độ dành cho nhà phát triển)

Tiện ích không được phát hành trên cửa hàng tiện ích nào. Trình duyệt được hỗ trợ là Chrome (hoặc trình duyệt Chromium khác).

Mỗi lần merge vào `main` sẽ phát hành một tệp zip cài đặt được ngay trên trang [Releases](https://github.com/yysu-org/read-frog-export/releases). Tải `read-frog-export-<version>-chrome.zip` từ bản phát hành mới nhất, giải nén, rồi làm theo các bước 2–4 bên dưới và chọn thư mục đã giải nén. Để tự build:

1. Cài [Node.js](https://nodejs.org/) và [pnpm](https://pnpm.io/), rồi build:

   ```sh
   pnpm install
   pnpm build
   ```

   Lệnh này ghi tiện ích chưa đóng gói vào `.output/chrome-mv3/` và tệp zip vào `.output/read-frog-export-<version>-chrome.zip`.
2. Mở `chrome://extensions` và bật **Chế độ dành cho nhà phát triển**.
3. Nhấn **Tải tiện ích đã giải nén** và chọn thư mục `.output/chrome-mv3`.
4. Nếu muốn, ghim Read Frog Exporter vào thanh công cụ.

Tiện ích chỉ yêu cầu `activeTab`, `scripting`, `storage`, `clipboardWrite` và `downloads`. Nó không có quyền truy cập trang web nào: nó chỉ đọc một trang khi bạn nhấn nút trên thanh công cụ hoặc một phím tắt của nó trên thẻ đó.

## Cách dùng

Trước tiên, dịch trang bằng Read Frog ở **chế độ song ngữ** (Bilingual Mode) hoặc **chế độ chỉ bản dịch** (Translation-only Mode), rồi xuất trang.

### Cửa sổ bật lên

Nhấn nút trên thanh công cụ để mở cửa sổ bật lên:

- **Bố cục** (Layout) chọn cách Markdown sắp xếp **bản gốc** (Original) và **bản dịch** (Translation) (xem [Cài đặt](#cài-đặt)). Lựa chọn được lưu vào cùng một cài đặt với trang cài đặt.
- **Lưu vào Obsidian** (khi đã đặt tên kho) hoặc **Tải Markdown xuống** (khi chưa đặt) xuất trang thành Markdown.
- **Xuất PDF** mở một trang in và hộp thoại in của trình duyệt.
- **Dịch toàn trang rồi xuất** chạy một lần **cuộn hoàn tất** (Completion Scroll), sau đó xuất Markdown. Tiện ích luôn hỏi trước, vì để Read Frog dịch phần còn lại của trang có thể tiêu tốn hạn mức dịch trả phí của bạn.

Sau khi xuất, cửa sổ bật lên cho biết có bao nhiêu **đơn vị dịch** **đã dịch** (Translated) trên tổng số tìm thấy. Ở **chế độ chỉ bản dịch**, nó cũng cho biết không có **bản gốc**. Với **Bỏ bản dịch** (Translation Omitted), nó chỉ cho biết Markdown chứa văn bản gốc.

Khi không có gì để xuất, không tệp nào được tạo và cửa sổ bật lên cho biết lý do:

- trang không có **bản dịch** nào ("Hãy dịch trang bằng Read Frog trước");
- trang có dấu vết của Read Frog nhưng không tìm thấy **đơn vị dịch** nào. Thường là do một bản cập nhật của Read Frog đã thay đổi mã đánh dấu; thông báo có liên kết đến [trình theo dõi lỗi](https://github.com/yysu-org/read-frog-export/issues) để bạn báo cáo;
- với **Bỏ bản dịch**, **chế độ chỉ bản dịch** của Read Frog đã thay thế ít nhất một **bản gốc** trên trang ("hãy chuyển Read Frog sang chế độ song ngữ"). Không có gì được xuất, kể cả những đơn vị vẫn còn **bản gốc**.

Với **Bỏ bản dịch**, trang chưa có **bản dịch** nào vẫn xuất được, miễn là tìm thấy các **đơn vị dịch** của nó.

### Trang chưa dịch xong

Nếu có ít nhất một đơn vị trong **phạm vi xuất** (Export Scope) vẫn **đang chờ** (Pending), quá trình xuất dừng lại (trừ khi xuất Markdown với **Bỏ bản dịch**, vốn không cần **bản dịch**) và đưa ra ba lựa chọn:

- **Xuất phần đã dịch**: xuất ngay. Các đơn vị **đang chờ**, **thất bại** (Failed) và **chưa dịch** (Untranslated) được xuất dưới dạng **bản gốc**.
- **Chờ dịch xong**: sau khi xác nhận, một lần **cuộn hoàn tất** cuộn qua trang để Read Frog dịch, và việc xuất chạy khi xong. Lần cuộn kết thúc khi đã đến cuối trang và không còn gì **đang chờ**, dừng sau tối đa 60 giây và đưa trang về vị trí cuộn của bạn. Nếu hết thời gian, cửa sổ bật lên cho biết còn bao nhiêu đơn vị **đang chờ** và đưa ra **Vẫn xuất** hoặc **Hủy**.
- **Hủy**.

Cuộn là việc duy nhất tiện ích làm với trang.

### Phím tắt

| Lệnh | Phím tắt mặc định |
| --- | --- |
| Xuất Markdown | `Alt+Shift+E` |
| Xuất PDF | không có; tự gán |

Đổi hoặc gán phím tắt tại `chrome://extensions/shortcuts`. Phím tắt mở cửa sổ bật lên và chạy việc xuất ở đó, nên bạn thấy cùng thông báo và cùng các lựa chọn **trang chưa dịch xong** (Incomplete Page) như khi nhấn nút.

### Cài đặt

Mở cài đặt từ trang **Chi tiết** của tiện ích trong `chrome://extensions` (**Tùy chọn tiện ích**), hoặc nhấn chuột phải vào nút trên thanh công cụ và chọn **Tùy chọn**. Thay đổi được lưu ngay khi bạn thực hiện và được đồng bộ giữa các trình duyệt của bạn qua bộ nhớ đồng bộ của Chrome.

| Cài đặt | Mặc định | Ý nghĩa |
| --- | --- | --- |
| Tên kho Obsidian | trống | Kho nơi ghi chú được tạo. Để trống để tải tệp Markdown xuống thay thế. |
| Thư mục trong kho | trống (gốc của kho) | Thư mục nơi ghi chú được tạo. |
| Bố cục | **Trích dẫn bản gốc** | Cách Markdown sắp xếp **bản gốc** và **bản dịch**. Cũng chọn được trong cửa sổ bật lên. |
| Phạm vi xuất | **Chỉ bài viết chính** (Article Scope) | **Chỉ bài viết chính** hoặc **Toàn trang** (Whole-page Scope). |

**Phạm vi xuất**: **Chỉ bài viết chính** dùng Mozilla Readability để tìm bài viết chính và bỏ qua thanh điều hướng, thanh bên và bình luận. Nếu không phát hiện được bài viết, toàn trang sẽ được xuất. Hãy chuyển sang **Toàn trang** khi việc phát hiện bài viết chọn sai vùng.

**Bố cục** (chỉ Markdown):

- **Trích dẫn bản gốc** (Original Quoted): mỗi **bản gốc** dưới dạng khối trích dẫn, theo sau là **bản dịch** của nó.
- **Bỏ bản gốc** (Original Omitted): chỉ **bản dịch**.
- **Thu gọn bản gốc** (Original Folded): **bản dịch**, theo sau là **bản gốc** trong một callout Obsidian `[!quote]-` được thu gọn.
- **Bỏ bản dịch**: chỉ **bản gốc**.

### Đích

**Obsidian** (khi đã đặt tên kho): ghi chú được ghi vào bộ nhớ tạm, rồi một liên kết `obsidian://new` yêu cầu Obsidian tạo ghi chú từ bộ nhớ tạm trong kho và thư mục đã cài đặt. Nội dung bộ nhớ tạm của bạn bị thay bằng ghi chú, và cửa sổ bật lên sẽ cho bạn biết. Xuất lại cùng một trang sẽ tạo thêm một ghi chú thay vì ghi đè ghi chú đầu tiên. Nếu Obsidian không mở, ghi chú vẫn còn trong bộ nhớ tạm để bạn dán thủ công.

**Tải Markdown xuống** (khi chưa đặt kho): ghi chú được lưu qua mục tải xuống của trình duyệt.

**PDF**: **tài liệu** mở trong một trang in với bố cục song ngữ cố định (mỗi **bản gốc** bằng chữ xám nhỏ hơn phía trên **bản dịch** của nó; chỉ có **bản dịch** ở **chế độ chỉ bản dịch**), kèm phông chữ tiếng Trung, tiếng Nhật và tiếng Hàn. Trang in chờ hình ảnh tối đa 10 giây rồi mở hộp thoại in của trình duyệt; hãy chọn **Lưu dưới dạng PDF** tại đó. Cài đặt **bố cục** không áp dụng cho PDF; **phạm vi xuất** thì có.

### Nội dung Markdown

- Frontmatter gồm `title`, `original_title` (nếu có), `source`, `saved` (ngày địa phương, `YYYY-MM-DD`) và `tags: [readfrog, translation]`. Với **Bỏ bản dịch**, `title` là tiêu đề gốc, không có `original_title` và thẻ là `[readfrog]`.
- Đề mục cao nhất của trang trở thành tiêu đề ghi chú, dùng **bản dịch** của nó (**bản gốc** với **Bỏ bản dịch**); các đề mục khác được nâng lên một cấp. Nếu trang không có đề mục, tiêu đề thẻ sẽ được dùng.
- Tên tệp là `YYYY-MM-DD <tiêu đề>`, bỏ các ký tự Obsidian không cho phép, tối đa 120 ký tự.
- Đề mục và mục danh sách chỉ hiển thị **bản dịch** ở mọi **bố cục** trừ **Bỏ bản dịch**, nơi chúng chỉ hiển thị **bản gốc**. Ô bảng hiển thị **bản dịch**, một dấu xuống dòng, rồi **bản gốc** (chỉ **bản dịch** với **Bỏ bản gốc**, chỉ **bản gốc** với **Bỏ bản dịch**).
- Giữ nguyên danh sách có thứ tự và danh sách lồng nhau, khối trích dẫn, khối mã (không thay đổi), bảng và hình ảnh (liên kết đến địa chỉ gốc).
- **Bản gốc** giữ liên kết và định dạng nội dòng của nó.
- Đơn vị không có **bản dịch** (**chưa dịch**, **đang chờ** hoặc **thất bại**) xuất hiện dưới dạng **bản gốc**.
- Các đoạn trùng lặp và trống bị loại bỏ, cùng với các phần tử giao diện, biểu tượng tải và thông báo lỗi riêng của Read Frog.
- Nội dung bên trong các shadow root mở được bao gồm.

## Hạn chế đã biết

- **Bản cập nhật của Read Frog có thể làm hỏng việc trích xuất.** Tiện ích phụ thuộc vào tên lớp và tên thuộc tính nội bộ của Read Frog. Một bản phát hành Read Frog có thể đổi chúng mà không báo trước; khi đó cửa sổ bật lên cho biết không tìm thấy bản dịch và đưa liên kết đến trình theo dõi lỗi.
- **Không có bản gốc ở chế độ chỉ bản dịch.** Read Frog thay thế văn bản trên trang và chỉ giữ **bản gốc** trong bộ nhớ của chính nó, nên bản xuất chỉ chứa **bản dịch**, và **Bỏ bản dịch** không thể xuất trang này.
- **Bản dịch không có liên kết hay định dạng.** Ở **chế độ song ngữ**, **bản dịch** là văn bản thuần. Liên kết và phần nhấn mạnh chỉ còn trong **bản gốc**, và bị mất với **Bỏ bản gốc**.
- **Không đọc iframe.** Nội dung bên trong iframe không được xuất.
- **Không đoán các đơn vị chưa dịch.** Đơn vị mà Read Frog chưa xử lý trông giống hệt đơn vị nó chọn bỏ qua; cả hai đều được xuất dưới dạng **bản gốc**, và chỉ các đơn vị **đang chờ** mới khiến trang thành **trang chưa dịch xong**.
- **Obsidian đôi khi cần nhấn thêm một lần.** Khi một lần xuất sang Obsidian được bắt đầu bằng phím tắt hoặc chạy sau một lần **cuộn hoàn tất**, Chrome chặn việc mở Obsidian vì không có lần nhấn gần đây trong cửa sổ bật lên. Ghi chú đã ở trong bộ nhớ tạm; nhấn **Mở trong Obsidian** trong cửa sổ bật lên để tạo ghi chú.
- **Phím tắt không làm gì khi không mở được cửa sổ bật lên.** Phím tắt hoạt động bằng cách mở cửa sổ bật lên. Ở những nơi Chrome không mở được cửa sổ bật lên (ví dụ ở chế độ toàn màn hình), nhấn phím tắt sẽ không có tác dụng; hãy dùng nút trên thanh công cụ.
- **Cuộn hoàn tất chờ toàn trang.** Trong khi cuộn, số đơn vị **đang chờ** được đếm trên toàn trang chứ không chỉ trong **phạm vi xuất**, nên nó có thể chờ (và thông báo hết thời gian có thể đếm) những đơn vị mà bản xuất sẽ bỏ ra.
- **Hình ảnh được liên kết, không được lưu.** Hình ảnh được tham chiếu bằng địa chỉ gốc và không được tải vào kho.
- **PDF đi qua hộp thoại in.** Không có tệp PDF trực tiếp; tùy chọn **Lưu dưới dạng PDF** trong hộp thoại in tạo ra nó.
- **Hiện chỉ có Chrome.** Chưa có bản build cho Firefox, dù thiết kế không có gì ngăn cản.
- **Không hỗ trợ phụ đề video.** Phụ đề do Read Frog dịch không được xuất.

## Dành cho người đóng góp

```sh
pnpm install
pnpm dev        # chạy tiện ích trong trình duyệt phát triển, tự tải lại
pnpm compile    # kiểm tra kiểu
pnpm test       # kiểm thử đơn vị Vitest với các fixture HTML mã đánh dấu của Read Frog
pnpm test:e2e   # build tiện ích e2e và chạy kiểm thử Playwright
pnpm build      # build production và zip vào .output/
```

[Workflow Release](../.github/workflows/release.yml) chạy `compile`, `test`, `test:e2e` và `build` trên mọi pull request. Mỗi lần push vào `main`, nó cũng phát hành một GitHub Release. `package.json` quyết định phiên bản chính và phụ; mỗi bản phát hành lấy số bản vá tiếp theo sau thẻ mới nhất của dòng đó, nên sau `0.1.0` là `v0.1.1`, `v0.1.2`, v.v. Để bắt đầu một dòng mới, đổi `version` trong `package.json`, ví dụ thành `0.2.0`. Ghi chú phát hành liệt kê các PR đã merge và các commit kể từ bản phát hành trước.

Chỉ bản build e2e thêm quyền truy cập `http://localhost/*`, vì Playwright không thể cấp `activeTab` bằng cách nhấn nút trên thanh công cụ. Bản phát hành không có quyền truy cập trang web nào.

### Khả năng tương thích với Read Frog

Mọi tên lớp và tên thuộc tính của Read Frog mà tiện ích phụ thuộc đều nằm trong một mô-đun, [`src/read-frog/selectors.ts`](../src/read-frog/selectors.ts), đã được kiểm chứng với **Read Frog 1.66.0** (`READ_FROG_VERIFIED_VERSION`). Khi một bản phát hành Read Frog làm hỏng việc trích xuất, mô-đun đó là nơi cần sửa; hãy cập nhật phiên bản đã kiểm chứng ở đó và trong README tiếng Anh.

Thuật ngữ nằm trong [GLOSSARY.md](../GLOSSARY.md), các quyết định nằm trong [docs/adr/](../docs/adr/).

### Bản dịch README

README tiếng Anh là bản chuẩn. Các bản dịch trong [`readmes/`](./) là dịch máy (trừ tiếng Trung phồn thể) và dùng tên nút, cài đặt và **bố cục** của giao diện trong từng ngôn ngữ. Khi thay đổi README tiếng Anh, hãy cập nhật mọi bản dịch trong cùng pull request; `pnpm test` sẽ thất bại khi đề mục hoặc liên kết ngôn ngữ của một bản dịch không còn khớp với README tiếng Anh.

### Bản dịch giao diện

Chuỗi giao diện nằm trong `public/_locales/<locale>/messages.json`. Ngôn ngữ giao diện theo ngôn ngữ trình duyệt, mặc định là tiếng Anh. Bản dịch cho các ngôn ngữ mà người duy trì không thể xem lại là dịch máy, nên cách diễn đạt có thể chưa chuẩn. Nếu bạn là người bản ngữ, rất hoan nghênh bạn sửa: hãy mở issue hoặc pull request cho `messages.json` của ngôn ngữ đó.

## Giấy phép

Read Frog Exporter là phần mềm tự do, phát hành theo [GNU General Public License v3.0](../LICENSE) (GPL-3.0), cùng giấy phép với Read Frog. Nó không chứa mã của Read Frog. Nó dùng [Mozilla Readability](https://github.com/mozilla/readability) (Apache-2.0) và [Turndown](https://github.com/mixmark-io/turndown) (MIT).
