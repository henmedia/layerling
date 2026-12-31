---
title: Uygulama olarak yükleme, çevrimdışı çalışma ve kendi sunucunuzda barındırma
summary: Ağ bağlantısı olmadan bile layerling uygulamasını normal bir program gibi başlatma ve kendi bilgisayarınızda çalıştırma yöntemleri.
---

## Uygulama olarak yükleme

layerling normal bir program gibi yüklenebilir. Bu şekilde adres çubuğu olmayan kendi penceresine ve simgesine sahip olur. İlk ziyaretten sonra **internet olmadan** da başlar. Tasarımlarınız bilgisayarınızda kalır. Yüklemeye değer: Uygulama her seferinde yeniden indirilmek zorunda kalmadığı için daha hızlı açılır, internet olmadan çalışır ve sunucu yükünü azaltır. Hiçbir şey kaybetmezsiniz; çünkü layerling yeni bir sürüm çıktığında size yine de bildirir. Bu aynı zamanda tasarımlarınızı da korur: Mac, iPhone ve iPad'deki Safari yedi gün boyunca ziyaret edilmeyen bir web sitesinin depolanan verilerini siler, ancak yüklü bir uygulamanın verilerini silmez.

İlk açılışta layerling çevrimdışı kopyasını (yaklaşık 100 MB) arka planda depolar. İşlem tamamlanır tamamlanmaz sağ altta {{ui:offlineReady.title}} mesajını gösteren bir kart belirir. İlk kez internet bağlantınızı kesmeden önce bu kartın görünmesini bekleyin. Arayüz dillerinden çevrimdışı kopyada İngilizce ve burada kullandıklarınız bulunur; başka bir dili bağlıyken bir kez seçin, o da çevrimdışı çalışır.

Tarayıcınız destekliyorsa başlangıç sayfasında {{ui:installHint.install}} düğmesini içeren bir ipucu görünür. Aksi durumda:

- **Chrome ve Edge:** Adres çubuğunun sağındaki yükleme simgesine tıklayın veya tarayıcı menüsünden "Uygulama olarak yükle" seçeneğini seçin.
- **Mac'te Safari:** "Dosya" menüsü, ardından "Dock'a Ekle".
- **iPhone ve iPad'de Safari:** Paylaş simgesi, ardından "Ana Ekrana Ekle".
- **Firefox:** Windows'ta 143 sürümünden itibaren adres çubuğunun sağındaki "Sekmeyi görev çubuğuna ekle" simgesine tıklayın; gizli pencerede bu simge yer almaz. Tasarımlarınız olduğu gibi kalır. Diğer sistemlerde layerling yine de bir sekmede çevrimdışı olarak başlatılabilir.

Başlangıç sayfasındaki ipucunu {{ui:installHint.dismiss}} ile kapatabilirsiniz. Chrome veya Edge'de yüklü uygulamayı ikinci kez başlattığınızda yeni bir pencere açmak yerine açık olan pencere öne getirilir.

Bilgisayarda, Chrome veya Edge üzerinden yüklenen layerling aynı zamanda `.lyl` dosyaları için bir program olarak kaydedilir: Dosya yöneticisinde bir tasarıma çift tıklamak dosyayı layerling içinde açar ve [[Ctrl]]+[[S]] değişiklikleri doğrudan o dosyaya kaydeder. Aynısı `.stl` ve `.3mf` dosyaları için de geçerlidir; bu dosyalar, tıpkı başlangıç sayfasındaki {{ui:dashboard.importGeometry}} seçeneğinde olduğu gibi yeni bir tasarım olarak açılır. Bunlar için layerling uygulamasını varsayılan yapmak üzere "Birlikte aç" menüsünden seçip sistemin her zaman bunu kullanmasını sağlayın. Android'de bu özellik çalışmaz, çünkü tarayıcı yüklü web uygulamaları için dosya ilişkilendirmesi sunmaz; tasarımlarınızı başlangıç sayfasındaki {{ui:dashboard.importGeometry}} üzerinden açın.

## Güncellemeler

Daha yeni bir sürüm mevcut olduğunda layerling bunu başlangıç sayfasında gösterir. Nelerin değiştiğini {{ui:dashboard.updateBannerLink}} üzerinden okuyabilirsiniz. Sürüm numarası sağ alt köşededir. layerling.com adresinde sayfayı yeniden yükledikten sonra yeni sürüme geçersiniz. Kendi bilgisayarınızda çalışan bir kopya bunun yerine {{ui:dashboard.updateBannerLocalLink}} bağlantısını gösterir: "layerling server" penceresini kapatıp layerling'i "Start layerling" ile yeniden başlatın, güncellemeyi kendisi alır.

layerling.com üzerinde ve diğer web sunucularında açık bir sayfa güncellemeyi kendiliğinden fark eder. Ara sıra, sekmeye geri döndüğünüzde veya ihtiyaç duyduğu bir program dosyası artık bulunmadığında derhal sunucuya sürümünü sorar. Bu arada yeni bir sürüm yüklendiyse sağ altta bunu bildiren ve yenilikleri listeleyen bir kart görünür. {{ui:newVersion.reload}} önce açık olan tasarımınızı tarayıcıya kaydeder ve ardından sayfayı yeniden yükler; tasarımınız bıraktığınız gibi geri gelir. {{ui:newVersion.later}} kartı 15 dakikalığına erteler. Çok geçmeden sayfayı yeniden yükleyin: Eski sürümde kalan bir sayfa, yeni sürümün uyumsuz parçalarını yükleyebilir. Aynı kart bu durum zaten gerçekleştiğinde de görünür: Yalnızca ilk ihtiyaç duyduğunuzda yüklenen CAD çalışanları (workers) hangi derlemeye ait olduklarını bildirir ve bir güncellemeden sonra ya da eski bir sürümün depolanmış kopyasıyla çalışılırken sayfanın kendi derlemesiyle eşleşmezse, ikisi birbiriyle uyumsuz hale gelmeden önce kart sizden sayfayı yeniden yüklemenizi ister.

layerling birden fazla sekmede açık olduğunda sekmeler birbirini kontrol eder: Başka bir sekme zaten daha yeni bir sürüm çalıştırıyorsa, eski sekmenin alt kısmındaki bir not sizden sayfayı yeniden yüklemenizi ister. Aynı tasarım iki sekmede birden açıksa her ikisi de sizi uyarır; çünkü otomatik olarak kaydederler ve birbirlerinin üzerine yazarlar. Zaten bir sekme açıkken layerling uygulamasını bir sekmede daha açarsanız, yeni sekme eski sekmede devam etmenizi önerir ve kendini kapatmayı teklif eder. Örneğin iki tasarımı yan yana görmek için bilerek iki sekme kullanmak istiyorsanız orada {{ui:tabs.keepHere}} seçeneğine tıklayın. Bu kılavuz da kendi sekmesinde açılır: Yanında layerling açıkken sağ üstteki düğmesi "Düzenleyiciye dön" olarak görünür ve düzenleyiciyi ikinci kez açmak yerine kılavuzu kapatır.

## Dil ve görünüm

Dili sağ üstteki dil listesinden seçebilirsiniz. Yanındaki renk şeması; {{ui:theme.short.system}} (işletim sistemini takip eder), {{ui:theme.short.light}}, {{ui:theme.short.silver}}, {{ui:theme.short.dark}} ve nötr koyu gri bir ton olan {{ui:theme.short.graphite}} seçeneklerini sunar.

Yalnızca birkaç dile ihtiyacınız varsa, listenin sonundaki {{ui:common.languageChoose}} yalnızca işaretlediklerinizi bırakır; {{ui:common.languageShowAll}} hepsini geri getirir.

## Kendi bilgisayarınızda veya sunucunuzda çalıştırma

layerling özgür bir yazılımdır (AGPL-3.0) ve örneğin bir atölyede, kulüpte veya okulda kendi bilgisayarınızda ya da sunucunuzda çalıştırılabilir. Bunun için [GitHub'daki README](https://github.com/henmedia/layerling/blob/main/README.md#getting-started) dosyasında açıklanan birkaç yöntem vardır:

- **Windows'ta hızlı başlangıç:** PowerShell'deki tek bir satır her şeyi yükler ve masaüstüne bir kısayol ekler. layerling zaten çalışıyorsa kısayola tekrar çift tıklamak ikinci bir sunucu başlatmaz, yalnızca sayfayı açar.
- **Docker:** Node.js kurulumu gerektirmeden NAS cihazları ve ev sunucuları içindir. Her sürüm, amd64 ve arm64 mimarileri için Docker Hub'da (ayrıca `ghcr.io/henmedia/layerling` adresinde) `henmedia/layerling` adıyla hazır bir imaj olarak sunulur; `docker run -d -p 3000:3000 -v layerling-thumbnails:/app/.codex/project-thumbnails henmedia/layerling:latest` komutu imajı başlatır, bir NAS üzerinde ise konteyner yöneticisinin kayıt defterinde (registry) aratarak bulabilirsiniz. `layerling-thumbnails` birimi (volume) başlangıç sayfasındaki önizleme resimlerini güncellemeler boyunca korur; bu birim olmadan, konteyner her yeniden oluşturulduğunda tasarımı tekrar açana kadar bu resimler görünmez.
- **Statik dışa aktarım:** Çıktı, herhangi bir web sunucusunun sunabileceği düz dosyalardan oluşur. Bu dosyalar bir alt klasörde değil, doğrudan bir adresin kök dizininde (`https://layerling.example.com/` veya `http://192.168.0.5:8080/`) yer almalıdır ve doğrudan diskten açılmamalıdır; adımlar README dosyasında yer alır. `index.html` dosyasının yanında yazılabilir bir `store` klasörü ve sunucuda PHP bulunduğunda, tasarımlar için paylaşılan depolama alanı olarak da işlev görür.

Yapay zeka asistanları için MCP köprüsü yalnızca geliştirme sunucusunda veya bu özelliği etkinleştirdiğiniz kendi barındırdığınız bir kopyada bulunur; bkz. [Yapay zeka ile tasarım](chapter:ai-with-mcp).

## layerling'i okullarda ve sınıflarda kullanma

layerling hesap ve kayıt gerektirmez; bu sayede bir sınıf tarayıcıda veya yüklü çevrimdışı uygulamada hemen çalışmaya başlayabilir. Yerleşik sınıf kodları, öğrenci girişleri veya eğitim tamamlama listeleri bilinçli olarak layerling'in bir parçası değildir; ancak ayarları ve sunucu seçenekleri tipik sınıf düzenlerini karşılar:

- **Tanıdık kontroller ve sadeleştirilmiş araç çubuğu:** {{ui:workspace.classicLook}}, Tinkercad'den tanıdık beyaz çalışma düzlemini, milimetre ızgarasını, kenar çizgilerini ve üstten aydınlatmayı ayarlar; {{ui:workspace.selectBeforeMoving}} ise yanlışlıkla sürüklemeleri önler. Daha küçük yaş grupları için {{ui:workspace.simpleMode}} (`?mode=simple` ile biten bir bağlantı veya sunucuda `LAYERLING_SIMPLE_MODE=always`) şeridi ve şekil kitaplığını temel araçlara indirger, düğmeleri büyütür ve başlangıç sayfasındaki dış bağlantıları kaldırır. Kendi sunucunuzda `LAYERLING_EDITOR_PROFILE` ile şerit araçları ve varsayılan ayarlar her sınıfa göre ayrı ayrı uyarlanabilir.
- **Başlangıç tasarımları ve ders yönergeleri:** Bir `.lyl` dosyası yalnızca 3B gövdeleri ve geçmişlerini değil, aynı zamanda çalışma düzlemine veya parçalara sabitlenmiş [notları](chapter:measuring-and-notes) ve [{{ui:editor.attachments}}](chapter:files-and-saving) öğelerini (`.md`, `.txt`, görsel veya PDF biçiminde çalışma kağıtları) de taşır. Öğrencilerin açması için kısmen hazırlanmış bir başlangıç `.lyl` dosyası dağıtabilir veya dosyayı paylaşılan bir sunucu klasörüne koyup öğrencilerin {{ui:dashboard.openCopy}} seçeneğini kullanmasını sağlayarak şablonu değiştirmeden herkesin kendi kopyasında çalışmasını sağlayabilirsiniz.
- **Okul ağında veya sunucuda merkezi depolama:** Tarayıcı verilerinin sıfırlandığı veya öğrencilerin yer değiştirdiği ortak bilgisayar laboratuvarlarında layerling'i `LAYERLING_SHARED_PROJECTS_DIR` ve `LAYERLING_NEW_DESIGNS_ON_SERVER=always` ile çalıştırın (bkz. [`docs/docker`](https://github.com/henmedia/layerling/blob/main/docs/docker/README.md)); böylece {{ui:dashboard.newOnServer}} sürekli açık kalır ve her tasarım sunucuda bir `.lyl` dosyası olarak kaydedilir.
- **Öğrenci başına ayrı klasörler ve öğretmen incelemesi:** Güvenilir bir sınıf yerel ağında (LAN), paylaşılan sunucu klasöründeki sınıf veya öğrenci alt klasörleri, biri yardıma ihtiyaç duyduğunda öğretmenin herhangi bir tasarımı doğrudan başlangıç sayfasından açmasına olanak tanır. Öğrencilerin oturum açıp yalnızca kendi dosyalarını görmesi gereken durumlarda, layerling'in önüne kimlik doğrulamalı bir ters vekil sunucu (HTTP Basic Auth veya Authelia, oauth2-proxy ya da Cloudflare Access gibi okul SSO çözümleri) koyun ve `LAYERLING_USER_HEADER` ayarını yapın: her öğrenci kendine ait yalıtılmış bir `.users/<user>/` klasörü alırken, öğretmen sunucu dizinindeki herhangi bir `.users/<user>/*.lyl` dosyasını inceleyebilir, içine dosya kopyalayabilir veya açabilir.
- **Öğretmen erişimi:** `LAYERLING_TEACHERS` ayarına öğretmenlerin oturum açma adlarını virgülle ayırarak yazın (örneğin `LAYERLING_TEACHERS=ogretmen@okul.tr`). Sunucu sekmeleri o zaman tüm öğrencilerin klasörlerini içeren bir {{ui:shared.studentsFolder}} klasörünü salt okunur gösterir: bir öğrencinin tasarımını açmak öğretmenin kendi klasöründe bir kopya oluşturur ve öğrencinin dosyası olduğu gibi kalır.
- **Hazır bir sınıf aracı:** [classling](https://github.com/ProggroP/classling) bağımsız bir projedir (AGPL-3.0), layerling'in parçası değildir ve bizce test edilmemiştir. Öğretmenler kodla sınıf oluşturur, öğrenciler sınıf kodu ve takma adla e-posta olmadan giriş yapar, öğretmenler başlangıç tasarımlarını dağıtır ve herkesin çalışmasını görür. Sıradan bir PHP barındırmasında, değiştirilmemiş layerling dışa aktarımının önünde çalışır ve `LAYERLING_USER_HEADER` ile `LAYERLING_TEACHERS` değişkenlerini kullanır.

## Yardım ve geri bildirim

- Düzenleyicideki {{ui:editor.group.help}} alanında, en önemli adımları ve [klavye kısayolları](chapter:shortcuts) genel bakışını içeren {{ui:editor.guide}} bulunur. Hızlı rehberin her bölümünde buradaki ilgili bölüme yönlendiren bir soru işareti vardır. Hızlı rehberin üst kısmındaki {{ui:guide.fullGuide}} bu kılavuzu açar; komut araması ([[Ctrl]]+[[K]]) ile de kılavuza ulaşabilirsiniz.

![Düzenleyicideki hızlı rehber. Başkalarının videoları üstte listelenir ve her bölümde bir soru işareti bulunur.](shot:quick-guide)

- Sorularınızı, isteklerinizi ve hata bildirimlerinizi [forumda](https://forum.drucktipps3d.de/forum/board/127-layerling/) ve [GitHub](https://github.com/henmedia/layerling/discussions) üzerinden paylaşabilirsiniz.
- Hangi sürümde nelerin değiştiği, başlangıç sayfasının ve düzenleyicinin en altında bulabileceğiniz sürüm notlarında yer alır.
