# Read Frog Exporter

[English](../README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Русский](README.ru.md) · **Türkçe** · [Tiếng Việt](README.vi.md)

> Bu belge makine çevirisidir; esas alınan metin [İngilizce sürümdür](../README.md). Anadili Türkçe olanların düzeltmelerine açığız: doğrudan bu dosya için bir pull request açın.

[Read Frog](https://github.com/mengxi-ream/read-frog) ile çevrilmiş bir web sayfasını temiz bir belge olarak kaydeden bir tarayıcı uzantısı: Obsidian kasanızda bir Markdown notu, bir Markdown indirmesi ya da bir PDF.

Hiçbir şeyi kendisi çevirmez. Bir **dışa aktarma** (Export) başlattığınızda, Read Frog'un sayfaya zaten yerleştirdiği **çeviri birimlerini** (Translation Unit) okur, bunlardan bir **belge** (Document: başlık, alt başlıklar, paragraflar, listeler, alıntılar, kod, tablolar, görseller) oluşturur ve bir **hedefe** (Destination) gönderir.

> **Resmî olmayan bir projedir.** Read Frog Exporter, Read Frog veya yazarlarıyla bağlantılı değildir; onlar tarafından onaylanmaz ve bakımı yapılmaz. Read Frog'un bir dışa aktarma özelliği ya da uzantılar için bir arayüzü yoktur ([mengxi-ream/read-frog#1231](https://github.com/mengxi-ream/read-frog/issues/1231)), bu yüzden bu uzantı Read Frog'un çıktısını sayfadan okur ve sayfaya asla yazmaz ([ADR 0001](../docs/adr/0001-read-only-dom-integration-with-read-frog.md)).

**Kalın** yazılan terimler [GLOSSARY.md](../GLOSSARY.md) dosyasında (İngilizce) tanımlanmıştır.

## Kurulum (geliştirici modu)

Uzantı hiçbir uzantı mağazasında yayımlanmamıştır. Desteklenen tarayıcı Chrome'dur (veya başka bir Chromium tarayıcısı).

`main` dalına yapılan her birleştirme, [Releases](https://github.com/yysu-org/read-frog-export/releases) sayfasında kurulmaya hazır bir zip yayımlar. En son sürümden `read-frog-export-<version>-chrome.zip` dosyasını indirin, açın ve aşağıdaki 2–4. adımları izleyerek açtığınız klasörü seçin. Kendiniz derlemek için:

1. [Node.js](https://nodejs.org/) ve [pnpm](https://pnpm.io/) kurun, ardından derleyin:

   ```sh
   pnpm install
   pnpm build
   ```

   Bu, paketlenmemiş uzantıyı `.output/chrome-mv3/` klasörüne, zip dosyasını da `.output/read-frog-export-<version>-chrome.zip` yoluna yazar.
2. `chrome://extensions` sayfasını açın ve **Geliştirici modu**nu açın.
3. **Paketlenmemiş öğe yükle**'ye tıklayın ve `.output/chrome-mv3` klasörünü seçin.
4. İsterseniz Read Frog Exporter'ı araç çubuğuna sabitleyin.

Uzantı yalnızca `activeTab`, `scripting`, `storage`, `clipboardWrite` ve `downloads` izinlerini ister. Hiçbir site izni yoktur: bir sayfayı yalnızca o sekmede araç çubuğu düğmesine tıkladığınızda veya kısayollarından birine bastığınızda okur.

## Kullanım

Önce bir sayfayı Read Frog ile **iki dilli modda** (Bilingual Mode) ya da **yalnızca çeviri modunda** (Translation-only Mode) çevirin, sonra dışa aktarın.

### Açılır pencere

Açılır pencereyi açmak için araç çubuğu düğmesine tıklayın:

- **Düzen** (Layout), Markdown'ın **orijinal** (Original) ile **çeviriyi** (Translation) nasıl yerleştireceğini seçer (bkz. [Ayarlar](#ayarlar)). Seçim, ayarlar sayfasıyla aynı ayara kaydedilir.
- **Obsidian'a kaydet** (bir kasa adı ayarlandığında) veya **Markdown indir** (ayarlanmadığında), sayfayı Markdown olarak dışa aktarır.
- **PDF dışa aktar**, bir yazdırma sayfası ve tarayıcının yazdırma iletişim kutusunu açar.
- **Tüm sayfayı çevir, sonra dışa aktar**, bir **tamamlama kaydırması** (Completion Scroll) ve ardından Markdown dışa aktarmasını çalıştırır. Read Frog'a sayfanın geri kalanını çevirtmek ücretli çeviri kotanızı harcayabileceği için her zaman önce sorar.

Dışa aktarmadan sonra açılır pencere, bulunan **çeviri birimlerinden** kaçının **çevrildiğini** (Translated) söyler. **Yalnızca çeviri modunda** **orijinalin** kullanılamadığını da söyler. **Çeviri çıkarılmış** (Translation Omitted) seçiliyken yalnızca Markdown'ın orijinal metni içerdiğini söyler.

Dışa aktarılacak bir şey olmadığında dosya oluşturulmaz ve açılır pencere nedenini söyler:

- sayfada hiç **çeviri** yoktur ("Önce sayfayı Read Frog ile çevirin");
- sayfada Read Frog'un izleri vardır ama hiçbir **çeviri birimi** bulunamaz. Bu genellikle bir Read Frog güncellemesinin işaretlemesini değiştirdiği anlamına gelir; mesaj, bildirebilmeniz için [hata izleyicisine](https://github.com/yysu-org/read-frog-export/issues) bağlantı verir;
- **Çeviri çıkarılmış** seçiliyken Read Frog'un **yalnızca çeviri modu** sayfadaki en az bir **orijinali** değiştirmiştir ("Read Frog'u iki dilli moda geçirin"). Hiçbir şey dışa aktarılmaz, **orijinali** hâlâ duran birimler bile.

**Çeviri çıkarılmış** seçiliyken henüz hiç **çevirisi** olmayan bir sayfa da, **çeviri birimleri** bulunabildiği sürece dışa aktarılabilir.

### Tamamlanmamış sayfalar

**Dışa aktarma kapsamı** (Export Scope) içindeki en az bir birim hâlâ **bekliyorsa** (Pending), dışa aktarma durur (**çevirilere** ihtiyaç duymayan **Çeviri çıkarılmış** ile yapılan Markdown dışa aktarması hariç) ve üç seçenek sunar:

- **Çevrilmiş kısmı dışa aktar**: şimdi dışa aktarır. **Bekleyen**, **başarısız** (Failed) ve **çevrilmemiş** (Untranslated) birimler **orijinalleri** olarak dışa aktarılır.
- **Çevirinin bitmesini bekle**: onayladıktan sonra bir **tamamlama kaydırması**, Read Frog'un çevirmesi için sayfayı kaydırır ve bittiğinde dışa aktarma çalışır. Kaydırma, sayfanın sonuna ulaşıldığında ve hiçbir şey **beklemediğinde** biter, en geç 60 saniyede durur ve sayfayı kaydırma konumunuza geri getirir. Süre dolarsa açılır pencere kaç birimin hâlâ **beklediğini** söyler ve **Yine de dışa aktar** veya **İptal** seçeneklerini sunar.
- **İptal**.

Kaydırma, uzantının sayfaya yaptığı tek şeydir.

### Klavye kısayolları

| Komut | Varsayılan kısayol |
| --- | --- |
| Markdown dışa aktar | `Alt+Shift+E` |
| PDF dışa aktar | yok; kendiniz atayın |

Kısayolları `chrome://extensions/shortcuts` sayfasında değiştirin veya atayın. Bir kısayol açılır pencereyi açar ve dışa aktarmayı orada çalıştırır; bu yüzden tıkladığınızda gördüğünüz mesajların ve **tamamlanmamış sayfa** (Incomplete Page) seçeneklerinin aynısını görürsünüz.

### Ayarlar

Ayarları, `chrome://extensions` içindeki uzantının **Ayrıntılar** sayfasından (**Uzantı seçenekleri**) ya da araç çubuğu düğmesine sağ tıklayıp **Seçenekler**'i seçerek açın. Değişiklikler yapıldığı anda kaydedilir ve Chrome'un eşitlenen depolaması aracılığıyla tarayıcılarınız arasında eşitlenir.

| Ayar | Varsayılan | Anlamı |
| --- | --- | --- |
| Obsidian kasa adı | boş | Notların oluşturulduğu kasa. Bunun yerine Markdown dosyası indirmek için boş bırakın. |
| Kasadaki klasör | boş (kasa kökü) | Notun oluşturulduğu klasör. |
| Düzen | **Orijinal alıntılı** | Markdown'ın **orijinal** ile **çeviriyi** nasıl yerleştirdiği. Açılır pencereden de seçilebilir. |
| Dışa aktarma kapsamı | **Yalnızca ana makale** (Article Scope) | **Yalnızca ana makale** veya **Tüm sayfa** (Whole-page Scope). |

**Dışa aktarma kapsamı**: **Yalnızca ana makale**, ana makaleyi bulmak için Mozilla Readability kullanır ve gezinmeyi, kenar çubuklarını ve yorumları dışarıda bırakır. Hiçbir makale algılanmazsa tüm sayfa dışa aktarılır. Makale algılaması yanlış bölgeyi seçtiğinde **Tüm sayfa**'ya geçin.

**Düzen** (yalnızca Markdown):

- **Orijinal alıntılı** (Original Quoted): her **orijinal** bir alıntı bloğu olarak, ardından **çevirisi**.
- **Orijinal çıkarılmış** (Original Omitted): yalnızca **çeviri**.
- **Orijinal katlanmış** (Original Folded): **çeviri**, ardından daraltılmış bir Obsidian `[!quote]-` callout'u içinde **orijinal**.
- **Çeviri çıkarılmış**: yalnızca **orijinal**.

### Hedefler

**Obsidian** (bir kasa adı ayarlandığında): not panonuza yazılır, ardından bir `obsidian://new` bağlantısı Obsidian'dan notu ayarlanan kasa ve klasörde panodan oluşturmasını ister. Panonuzun içeriği notla değiştirilir ve açılır pencere bunu size söyler. Aynı sayfayı yeniden dışa aktarmak, ilkinin üzerine yazmak yerine başka bir not oluşturur. Obsidian açılmazsa not panoda kalır, elle yapıştırabilirsiniz.

**Markdown indirme** (kasa ayarlanmadığında): not, tarayıcının indirmeleri aracılığıyla kaydedilir.

**PDF**: **belge**, sabit iki dilli bir düzene sahip bir yazdırma sayfasında açılır (her **orijinal**, **çevirisinin** üstünde daha küçük gri yazıyla; **yalnızca çeviri modunda** yalnızca **çeviriler**), Çince, Japonca ve Korece yazı tipleriyle. Yazdırma sayfası görseller için en fazla 10 saniye bekler, ardından tarayıcının yazdırma iletişim kutusunu açar; orada **PDF olarak kaydet**'i seçin. **Düzen** ayarı PDF'e uygulanmaz; **dışa aktarma kapsamı** uygulanır.

### Markdown'da neler var

- `title`, `original_title` (varsa), `source`, `saved` (yerel tarih, `YYYY-MM-DD`) ve `tags: [readfrog, translation]` içeren frontmatter. **Çeviri çıkarılmış** ile `title` orijinal başlıktır, `original_title` yoktur ve etiketler `[readfrog]` olur.
- Sayfanın en üstteki başlığı, **çevirisiyle** (**Çeviri çıkarılmış** ile **orijinaliyle**) notun başlığı olur; diğer başlıklar bir düzey yükselir. Sayfada başlık yoksa sekme başlığı kullanılır.
- Dosya adı `YYYY-MM-DD <başlık>` biçimindedir; Obsidian'ın izin vermediği karakterler çıkarılır ve en fazla 120 karakterdir.
- Başlıklar ve liste öğeleri, **Çeviri çıkarılmış** dışındaki her **düzende** yalnızca **çeviriyi** gösterir; **Çeviri çıkarılmış** ile yalnızca **orijinali** gösterir. Tablo hücreleri **çeviriyi**, bir satır sonunu, ardından **orijinali** gösterir (**Orijinal çıkarılmış** ile yalnızca **çeviri**, **Çeviri çıkarılmış** ile yalnızca **orijinal**).
- Numaralı ve iç içe listeler, alıntı blokları, kod blokları (değiştirilmeden), tablolar ve görseller (özgün adreslerine bağlantıyla) korunur.
- Bir **orijinal** bağlantılarını ve satır içi biçimlendirmesini korur.
- **Çevirisi** olmayan bir birim (**çevrilmemiş**, **bekleyen** veya **başarısız**) **orijinali** olarak görünür.
- Yinelenen ve boş metinler kaldırılır; Read Frog'un kendi arayüz öğeleri, yükleme göstergeleri ve hata bileşenleri de kaldırılır.
- Açık shadow root'ların içindeki içerik dahil edilir.

## Bilinen sınırlamalar

- **Read Frog güncellemeleri çıkarmayı bozabilir.** Uzantı, Read Frog'un dahili sınıf ve öznitelik adlarına dayanır. Bir Read Frog sürümü bunları haber vermeden değiştirebilir; o zaman açılır pencere hiçbir çeviri bulunamadığını söyler ve hata izleyicisine bağlantı verir.
- **Yalnızca çeviri modunda orijinal yoktur.** Read Frog sayfadaki metni değiştirir ve **orijinali** yalnızca kendi belleğinde tutar; bu yüzden dışa aktarma yalnızca **çevirileri** içerir ve **Çeviri çıkarılmış** sayfayı dışa aktaramaz.
- **Çevirilerde bağlantı veya biçimlendirme yoktur.** **İki dilli modda** bir **çeviri** düz metindir. Bağlantılar ve vurgular yalnızca **orijinalde** korunur ve **Orijinal çıkarılmış** ile kaybolur.
- **iframe'ler okunmaz.** iframe'lerin içindeki içerik dışa aktarılmaz.
- **Çevrilmemiş birimler tahmin edilmez.** Read Frog'un henüz ulaşmadığı bir birim, atlamayı seçtiği bir birimle aynı görünür; ikisi de **orijinalleri** olarak dışa aktarılır ve bir sayfayı **tamamlanmamış sayfa** yapan yalnızca **bekleyen** birimlerdir.
- **Obsidian bazen bir tıklama daha ister.** Bir Obsidian dışa aktarması klavye kısayoluyla başlatıldığında veya bir **tamamlama kaydırmasından** sonra çalıştığında, açılır pencerede yakın zamanda yapılmış bir tıklama olmadığı için Chrome Obsidian'ın açılmasını engeller. Not zaten panodadır; notu oluşturmak için açılır penceredeki **Obsidian'da aç**'a tıklayın.
- **Açılır pencere açılamadığında kısayol hiçbir şey yapmaz.** Kısayollar açılır pencereyi açarak çalışır. Chrome'un açılır pencere açamadığı yerlerde (örneğin tam ekranda) kısayola basmak hiçbir şey yapmaz; araç çubuğu düğmesini kullanın.
- **Tamamlama kaydırması tüm sayfayı bekler.** Kaydırma sırasında **bekleyen** sayısı yalnızca **dışa aktarma kapsamını** değil tüm sayfayı kapsar; bu yüzden dışa aktarmanın dışarıda bırakacağı birimleri bekleyebilir (ve zaman aşımı mesajında sayabilir).
- **Görseller kaydedilmez, bağlantı verilir.** Görsellere özgün adresleriyle başvurulur, kasaya indirilmez.
- **PDF, yazdırma iletişim kutusundan geçer.** Doğrudan bir PDF dosyası yoktur; yazdırma iletişim kutusundaki **PDF olarak kaydet** onu oluşturur.
- **Şimdilik yalnızca Chrome.** Firefox sürümü sunulmuyor, ancak tasarımda buna engel bir şey yok.
- **Video altyazısı yok.** Read Frog'un çevirdiği altyazılar dışa aktarılmaz.

## Katkıda bulunanlar için

```sh
pnpm install
pnpm dev        # uzantıyı yeniden yüklemeli bir geliştirme tarayıcısında çalıştır
pnpm compile    # tür denetimi
pnpm test       # Read Frog işaretlemesinin HTML fixture'larıyla Vitest birim testleri
pnpm test:e2e   # e2e uzantısını derle ve Playwright testlerini çalıştır
pnpm build      # üretim derlemesi ve zip, .output/ içine
```

[Release iş akışı](../.github/workflows/release.yml), her pull request'te `compile`, `test`, `test:e2e` ve `build` çalıştırır. `main` dalına yapılan her push'ta ayrıca bir GitHub Release yayımlar. Ana ve alt sürüm numarası `package.json` tarafından belirlenir; her sürüm, o serinin son etiketinden sonraki yama numarasını alır, yani `0.1.0`'ı `v0.1.1`, `v0.1.2` vb. izler. Yeni bir seri başlatmak için `package.json` içindeki `version` değerini örneğin `0.2.0` yapın. Sürüm notları, önceki sürümden bu yana birleştirilen PR'leri ve commit'leri listeler.

Yalnızca e2e derlemesi bir `http://localhost/*` site izni ekler, çünkü Playwright araç çubuğu düğmesine tıklayarak `activeTab` veremez. Yayımlanan derlemenin hiçbir site izni yoktur.

### Read Frog uyumluluğu

Uzantının dayandığı tüm Read Frog sınıf ve öznitelik adları tek bir modülde, [`src/read-frog/selectors.ts`](../src/read-frog/selectors.ts) içinde toplanmıştır ve **Read Frog 1.66.0** (`READ_FROG_VERIFIED_VERSION`) ile doğrulanmıştır. Bir Read Frog sürümü çıkarmayı bozduğunda düzeltilecek yer bu modüldür; doğrulanmış sürümü orada ve İngilizce README'de güncelleyin.

Terimler [GLOSSARY.md](../GLOSSARY.md) dosyasında, kararlar [docs/adr/](../docs/adr/) klasöründedir.

### README çevirileri

Esas alınan İngilizce README'dir. [`readmes/`](./) içindeki çeviriler makine çevirisidir (Geleneksel Çince hariç) ve her dilde arayüzdeki düğme, ayar ve **düzen** adlarını kullanır. İngilizce README'yi değiştirdiğinizde aynı pull request'te tüm çevirileri güncelleyin; bir çevirinin başlıkları veya dil bağlantıları artık İngilizce README ile eşleşmediğinde `pnpm test` başarısız olur.

### Arayüz çevirileri

Arayüz metinleri `public/_locales/<locale>/messages.json` dosyalarındadır. Arayüz dili tarayıcınızın dilini izler, varsayılan İngilizcedir. Bakımcının gözden geçiremediği dillere yapılan çeviriler makine çevirisidir, bu yüzden ifadeler yerinde olmayabilir. Anadili o dil olanların düzeltmelerine açığız: kendi dilinizin `messages.json` dosyası için bir issue veya pull request açın.

## Lisans

Read Frog Exporter, Read Frog ile aynı lisans olan [GNU General Public License v3.0](../LICENSE) (GPL-3.0) altında yayımlanan özgür bir yazılımdır. Read Frog kodu içermez. [Mozilla Readability](https://github.com/mozilla/readability) (Apache-2.0) ve [Turndown](https://github.com/mixmark-io/turndown) (MIT) kullanır.
