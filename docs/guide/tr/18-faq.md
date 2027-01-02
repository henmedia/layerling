---
title: Sık sorulan sorular
summary: Kaydetme, büyük modeller, radyuslar, yapay zeka ve yazdırma hakkında en çok sorulan sorulara kısa yanıtlar ve ayrıntılı açıklamalara bağlantılar.
contents: questions
---

Her yanıt kısadır ve sonunda konuyu tam olarak açıklayan rehber bölümüne bağlantı içerir. Üstteki arama kutusu, içindeki herhangi bir sözcükle bir soruyu bulur.

## Kaydetme ve yedeklemeler

### Tasarımlarım nerede saklanıyor ve bir bulut var mı?

Kendi bilgisayarınızdaki tarayıcıda. Hesap yoktur, bulut yoktur ve hiçbir şey yüklenmez; her değişiklik kendiliğinden kaydedilir. layerling'i kendi sunucusunda çalıştıranlar, tasarımları oradaki paylaşılan bir klasörde de tutabilir.

Ayrıntılar: [Tasarımlarınızın bulunduğu yer](chapter:files-and-saving#where-your-designs-live)

### Tasarımlarım kayboldu. Ne oldu?

Tasarımlar tek bir bilgisayardaki tek bir tarayıcıda bulunur. Sayfa için tarayıcı verileri temizlendiğinde silinirler; ayrıca başka bir tarayıcıda veya başka bir bilgisayarda görünmezler. Chrome, kapanırken site verilerini silecek şekilde ayarlıysa bunu, yüklü uygulama dahil, tüm pencereleri her kapandığında yapar; bunu `chrome://settings/content/siteData` altında kapatabilirsiniz. O zaman tema ve diğer ayarlar da varsayılanlarına döner. Mac, iPhone ve iPad'deki Safari, layerling uygulama olarak yüklenmediği sürece ziyaret edilmeyen bir sayfanın verilerini yedi gün sonra siler. Yedeğiniz varsa, başlangıç sayfasındaki {{ui:dashboard.restoreBackup}} tasarımları klasörleri ve resimleriyle birlikte geri getirir. Bir tasarımın kartı hâlâ oradaysa ancak içeriği kaybolmuşsa, layerling onu boş olarak açmaz, böylece üzerine hiçbir şey kaydedilmez; {{ui:dashboard.restoreBackup}} veya {{ui:backups.title}} ile geri getirin. İçeriğini kaybeden tasarımlar varsa {{ui:dashboard.backupAll}} yedeklemeden önce onları sayar ve yedek klasörü olduğu gibi bırakılır; böylece onları hâlâ içeren eski bir yedeğin üzerine yazılmaz.

Ayrıntılar: [Tasarımlarınız, yedeğiniz](chapter:files-and-saving#your-designs-your-backup)

### Her şeyi ve ayrıca kendiliğinden bir klasöre nasıl yedeklerim?

Başlangıç sayfasındaki {{ui:dashboard.backupAll}} tüm tasarımları tek bir ZIP dosyasında paketler. Bunun dışında layerling her tasarımın önceki sürümlerini kendiliğinden saklar ve Chrome ile Edge'de bunların her birini seçtiğiniz bir klasöre .lyl dosyası olarak yazabilir. Tarayıcıda tutulan sürümler tarayıcı verileri silindiğinde gider, bu nedenle ZIP dosyasının veya klasörün yerini almaz.

Ayrıntılar: [Önceki sürümler](chapter:files-and-saving#earlier-versions)

### Tarayıcı yedekleme klasörümün sistem dosyaları içerdiğini neden söylüyor?

Bu mesaj layerling'den değil tarayıcıdan gelir ve dosyalarınızda bir sorun olduğu anlamına gelmez. Chrome ve Edge, içinde ne olursa olsun İndirilenler, Belgeler ve Masaüstü klasörlerinin kendisini hiçbir web sayfasına açmaz. Bunların içinde yeni bir klasör oluşturun, örneğin İndirilenler içinde "layerling backups", ve {{ui:backups.folder}} altından o klasörü seçin. Başka bir sürücüdeki veya bulutla eşitlenen bir klasör daha da güvenlidir, çünkü sürücü arızasında bile korunur.

Ayrıntılar: [Önceki sürümler](chapter:files-and-saving#earlier-versions)

### iPhone veya iPad'de bir klasöre nasıl yedeklerim?

iPhone veya iPad'de {{ui:dashboard.backupAll}}, ZIP dosyasını paylaşım menüsüne aktarır. Orada "Dosyalara Kaydet" seçeneğini ve örneğin iPad'de veya iCloud Drive'da bir klasör seçin. Paketleme uzun sürerse, Safari bunun için yeni bir dokunuş istediğinden iletideki {{ui:status.backupShareNow}} öğesine dokunmak menüyü açar. Kaydetmeden menüyü kapatırsanız ileti {{ui:status.saveAsDownload}} seçeneğini sunar. İndirme olarak Safari, "layerling.com üzerindeki … öğesini indirmek istiyor musunuz?" diye sorar; bu, layerling.com adresinden indirme anlamına gelir.

Ayrıntılar: [Yedekleme ve aktarma](chapter:files-and-saving#backing-up-and-passing-on)

### iPad'de Dropbox'taki dosyalar layerling'de eksik görünüyor. Ne yapmalıyım?

iPad'deki dosya penceresi sistemin kendi penceresi olduğu için layerling yalnızca Dosyalar uygulamasının gösterdiğini görür. Dropbox uygulaması göstermesine rağmen klasörler veya dosyalar orada eksikse, iPad'de Dropbox'ı açın, Hesap → Ayarlar → Dosyalar bölümüne gidin ve “Tümünü klasik entegrasyona dönüştür” seçeneğini seçin. Ardından Dosyalar uygulamasını açıp Dropbox'a tekrar bakın.

Ayrıntılar: [Yedekleme ve aktarma](chapter:files-and-saving#backing-up-and-passing-on)

### Hangi yedek ZIP dosyalarını saklamam gerekir?

{{ui:dashboard.backupAll}} ile oluşturulan her ZIP, o andaki bu tarayıcıdaki her tasarımı klasörleri ve özel şekillerinizle birlikte içerir; bu nedenle yalnızca en yenisi her şeyi geri getirir. Eski ZIP dosyaları yalnızca sonradan sildiğiniz bir tasarım veya bir tasarımın daha eski bir durumu için gerekir. Son birkaç taneyi ve ayda bir taneyi saklamak fazlasıyla yeterlidir.

Ayrıntılar: [Yedekleme ve aktarma](chapter:files-and-saving#backing-up-and-passing-on)

### Bir tasarımı başka bir bilgisayara veya tarayıcıya nasıl taşırım?

Dışa aktarma penceresinden .lyl dosyası olarak kaydedin ve o dosyayı diğer bilgisayarda başlangıç sayfasından açın. Tüm tasarımlar için tek seferde burada {{ui:dashboard.backupAll}}, orada ise {{ui:dashboard.restoreBackup}} kullanın; zaten mevcut olan tasarımlar iki kez eklenmez. Yedekte zaten var olan bir tasarımın daha yeni bir sürümü varsa size sorulur: {{ui:backupDiffers.replace}} veya {{ui:backupDiffers.copy}}. Bu sayede iki bilgisayar güncel kalır: birinde {{ui:dashboard.backupAll}}, diğerinde {{ui:dashboard.restoreBackup}}.

Ayrıntılar: [Yedekleme ve aktarma](chapter:files-and-saving#backing-up-and-passing-on)

### Tarayıcının verilerini temizlediğimde ne olur?

O tarayıcıda saklanan tasarımlar ve layerling'in orada tuttuğu önceki sürümler silinir. {{ui:dashboard.backupAll}} ile alınan bir ZIP dosyasına, .lyl dosyalarınıza ve diskinizdeki yedekleme klasörüne dokunulmaz. Önce yedekleyin, sonra temizleyin.

Ayrıntılar: [Tasarımlarınız, yedeğiniz](chapter:files-and-saving#your-designs-your-backup)

### Ayarlarım yeni tasarımlarda kalmıyor. Ne yapmalıyım?

Ayarlar penceresindeki değişiklikler açık olan tasarım için geçerlidir. Her yeni tasarımın ve açtığınız her STL ya da 3MF dosyasının bunlarla başlaması için ayarlar penceresinin altındaki {{ui:workspace.makeDefault}} düğmesine basın; düğme ardından {{ui:workspace.defaultSaved}} gösterir. Bir şeklin özelliklerindeki {{ui:inspector.saveDefaults}} yalnızca o tür şeklin boyutunu, ayarlarını ve rengini saklar. Bir .lyl dosyası kendi ayarlarını getirir; {{ui:workspace.useMyDefault}} böyle bir tasarıma sizinkileri verir. layerling.com'da varsayılan tarayıcının depolama alanında tutulur, bu yüzden tarayıcı verilerini silmek, kapanırken de olsa, onu siler.

Ayrıntılar: [Ayarlar penceresi](chapter:view-and-workplane#ayarlar-penceresi)

### Parçaları başka tasarımlarda yeniden nasıl kullanırım?

Birçok tasarıma koymak istediğiniz parçayı {{ui:myShapes.title}} bölümünde saklayın: parçayı seçin, şekil kitaplığını açın ve {{ui:myShapes.saveSelection}} düğmesine tıklayın. Sonra onu herhangi bir tasarıma tek tıklamayla veya sürükleyerek eklersiniz. Seçilen parçalar yeni bir işe başlamak için ayrı bir tasarım olacaksa {{ui:newFromSelection.command}} komutunu (veya artı düğmesinde [[Shift]]/[[Ctrl]]+tık) kullanın; açık tasarımı değiştirmeden bırakabilir, kopyalanan parçaları kaldırabilir veya yeni tasarımı hemen açabilirsiniz.

Ayrıntılar: [Özel şekiller](chapter:shapes#oezel-sekiller), [Seçimden yeni tasarım](chapter:shapes#secimden-yeni-tasar-m)

### Daha eski bir duruma nasıl geri dönerim?

Geri Al adım adım geriye gider. Geçmiş görünümü tasarımı değiştirmeden her adımı bir kaydırıcıyla gösterir ve bunların herhangi birinden yeni bir tasarım oluşturabilir. Bugünün erken saatlerinden veya geçen haftadan bir durum için, önceki sürümler listesi eski bir sürümü yeni bir tasarım olarak açar ve geçerli olanı olduğu gibi bırakır.

Ayrıntılar: [Geriye bakış: geçmiş görünümü](chapter:select-and-arrange#looking-back-the-history-view) ve [Önceki sürümler](chapter:files-and-saving#earlier-versions)

### STL ve 3MF doğrudan proje klasörüme kaydedilebilir mi? Tekrar nasıl indirme olarak alırım?

Chrome ve Edge'de bir tasarımın ilk dışa aktarımı nereye kaydedileceğini sorar; sonraki dışa aktarımlar sormadan aynı dosyanın üzerine yazar. Tasarımın kendisi (LYL) de aynı şekilde çalışır ve [[Ctrl]]+[[S]] yine onun dosyasına kaydeder. Firefox ve Safari her zaman indirir; ancak tarayıcının ayarlarından her dosya için kayıt yerini sormasını sağlayabilirsiniz. Her seferinde indirme istiyorsanız ayarlarda STL ve 3MF için {{ui:workspace.stlAsDownload}}, tasarım için {{ui:workspace.lylAsDownload}} seçeneğini açın.

Ayrıntılar: [Dışa aktarma](chapter:files-and-saving#exporting) ve [Yedekleme ve aktarma](chapter:files-and-saving#backing-up-and-passing-on)

### Kaydetme iletişim kutusu kapandı ve dosya yok. Neden?

Tarayıcı, kullanamadığı bir iletişim kutusunu iptal ettiğiniz bir iletişim kutusuyla aynı şekilde bildirir ve bir virüs tarayıcısının engellediği bir dosya da yazılamaz. Üstteki ileti bu durumda dosyayı indirilenlerinize koyan {{ui:status.saveAsDownload}} seçeneğini sunar. İletişim kutusunu kalıcı olarak atlamak için ayarlarda {{ui:workspace.lylAsDownload}} ve {{ui:workspace.stlAsDownload}} seçeneklerini açın.

Ayrıntılar: [Yedekleme ve aktarma](chapter:files-and-saving#backing-up-and-passing-on)

## Yükleme ve güncellemeler

### İndirilecek bir uygulama var mı?

layerling tarayıcıdan yüklenir: ardından kendi simgesine ve penceresine sahip olur ve ağ olmadan başlar. İndirilecek bir yükleyici yoktur ve Windows, macOS, iOS, iPadOS, Linux veya başka herhangi bir sistem için de olmayacaktır: tarayıcı sürümü neredeyse her platformda zaten çalışır; her sistem için ayrı bir sürümün her güncellemede yeniden derlenmesi gerekir ve maliyetlidir, ayrıca Apple aygıtları için uygulamalar yalnızca Apple donanımında derlenebilir. Bu tür sürümler performans, güvenlik veya başka herhangi bir konuda avantaj sağlamaz; aksine ekstra yük getirir, çünkü her birinin kendi web sunucusunu içermesi gerekir. Orijinali yalnızca layerling.com adresindedir. **Başka herhangi bir siteden herhangi bir sistem için "layerling" yükleyicisi indirmeyin veya çalıştırmayın:** layerling'den gelmez ve kötü amaçlı yazılım içerebilir. Güvende olmak için layerling'i her zaman yalnızca layerling.com adresinden edinin. Kendi kopyanızı çalıştırmak için Windows için hızlı başlatma, Mac için hızlı başlatma ve bir Docker imajı mevcuttur.

Ayrıntılar: [Uygulama olarak yükleme](chapter:offline-and-install#installing-as-an-app) ve [Kendiniz çalıştırma](chapter:offline-and-install#running-it-yourself)

### layerling internet olmadan çalışır mı?

Evet, ilk ziyaretten sonra ağ olmadan başlar; en iyisi uygulama olarak yüklemektir — çevrimdışı kopya arka planda saklandıktan sonra CAD çekirdeği de bilgisayarınızda tutulur. Yalnızca Japonca ve Çince karakter kümeleri ile kılavuzun görselleri gerektiğinde indirilir. Arayüz dillerinden çevrimdışı kopyada İngilizce ve burada kullandıklarınız bulunur; başka bir dili bağlıyken bir kez seçin, o da çevrimdışı çalışır.

Ayrıntılar: [Uygulama olarak yükleme](chapter:offline-and-install#installing-as-an-app)

### Güncelleme nasıl alınır?

Kendiliğinden. Açık bir sayfa yeni bir sürümü fark eder ve yenilikleri içeren bir kart gösterir; {{ui:newVersion.reload}} önce açık tasarımı kaydeder, ardından yeni sürümü yükler. Başlangıç sayfası da daha yeni bir sürümü gösterir.

Ayrıntılar: [Güncellemeler](chapter:offline-and-install#updates)

### layerling'i kendi bilgisayarımda veya sunucumda nasıl çalıştırırım?

Windows ve Mac için tek satırlık hızlı kurulum, hazır Docker imajı (Docker Hub'da `henmedia/layerling` ve `ghcr.io/henmedia/layerling`, amd64 ve arm64 destekli) ve her web sunucusu için statik dışa aktarım vardır. Statik dışa aktarım bir adresin kök dizininde sunulmalıdır (alt klasörde değil ve doğrudan diskten açılmamalı); yazılabilir bir `store` klasörü ve PHP ile paylaşılan proje depolaması da sağlar. Docker veya Node üzerinde `LAYERLING_SHARED_PROJECTS_DIR` paylaşılan sunucu depolamasını açar ve yerel kopya yapay zeka araçları için MCP köprüsünü de içerir.

Ayrıntılar: [Kendi bilgisayarınızda veya sunucunuzda çalıştırma](chapter:offline-and-install#kendi-bilgisayar-n-zda-veya-sunucunuzda-cal-st-rma)

### Kendi kopyam "JavaScript heap out of memory" hatasıyla duruyor. Ne yapmalıyım?

Bilgisayarınızdaki küçük sunucunun belleği, layerling'i hazırlarken yetmedi. Bu, yaklaşık 8 GB belleği olan bilgisayarlarda oluyordu; yeni sürümler çok daha azını kullanır. "layerling server" penceresini kapatın ve layerling'i "Start layerling" kısayoluyla başlatın: önce güncellemeyi indirir. layerling'i ZIP dosyası olarak indirdiyseniz güncel olanı indirin. Kopyanız yeniden çalışana kadar layerling.com'u kullanabilirsiniz; bilgisayarınızda sunucu gerektirmez. Kendi kopyanızdaki tasarımlar orada görünmez, çünkü tarayıcı onları her adres için ayrı saklar; kaybolmadılar.

Ayrıntılar: [Kendi bilgisayarınızda veya sunucunuzda çalıştırma](chapter:offline-and-install#kendi-bilgisayar-n-zda-veya-sunucunuzda-cal-st-rma)

### Hangi tarayıcılar ve tabletler çalışır?

Bir bilgisayarda, tablette veya telefonda Chrome, Edge, Firefox ve Safari; 3B görünüm WebGL gerektirir. Yalnızca Chrome ve Edge'in yapabildiği birkaç şey vardır: kendi dosya ve klasörlerinize yazma, yedekleme klasörü ve .lyl dosyalarını çift tıklayarak açma. Tablette parmak, sol fare düğmesinin işlevini görür. Brave, `brave://flags` sayfasını açıp **File System Access API** ayarını Enabled olarak belirledikten ve Brave'i yeniden başlattıktan sonra kendi dosya ve klasörlerinize ve yedekleme klasörüne yazabilir; başlangıçta orada kapalıdır. Tablette uzun basmak sağ tık menüsünü ve {{ui:contextMenu.selectMultiple}} modunu açar, iki parmak yakınlaştırıp kaydırır ve görünüm çubuğundaki {{ui:camera.touchRotate}} ile dokunmatik tutamaç düğmesi yanlışlıkla taşımayı önler; Apple Pencil veya S Pen parmaktan daha hassas çalışır. iPad veya iPhone'da Safari'nin yedi günlük veri silme kuralının tasarımlarınızı silmemesi için layerling'i Paylaş → “Ana Ekrana Ekle” ile kurun.

Ayrıntılar: [Parmaklar ve kalem](chapter:tablet-and-touch#fingers-and-a-stylus)

### Görünüm çubuğum neden iki sütun halinde?

Çünkü 3B görünüm tek sütun için yeterince uzun değil; iki sütunda düğmelerinden hiçbiri alt kenarın altında kalmaz. Daha büyük kontroller ({{ui:workspace.toolbarSize}}) daha fazla yükseklik gerektirir: tek sütunda çubuk, orta boy kontrollerle yaklaşık 1030 px ve büyük kontrollerle yaklaşık 1430 px yüksekliğinde bir tarayıcı penceresi ister. {{ui:workspace.measureBar}} açık olduğunda çubuk üç düğme daha kısadır ve orta boy kontrollerle yaklaşık 920 px, büyük kontrollerle yaklaşık 1270 px yükseklikten itibaren tek sütunda kalır.

Ayrıntılar: [Görünüm çubuğu](chapter:view-and-workplane#the-view-bar)

### 3D farem algılanmıyor veya ters yöne dönüyor. Ne yapabilirim?

Chrome veya Edge'de ayarları açın ve {{ui:workspace.controls}} altında {{ui:workspace.spaceMouseConnect}} öğesine tıklayıp aygıtı seçin; bu yalnızca bir kez gereklidir. Tarayıcı bazı 3D fareleri oyun kumandası olarak da algılar: bu durumda layerling, bu tıklama olmadan başlığı hareket ettirdiğiniz anda böyle bir fareyi kullanmaya başlar. Ters yönde hissedilen bir yönü düğmenin altından işaretlersiniz; iki yöntem işaretlenen yönleri birbirinden ayrı tutar. Farenin ek düğmeleri kullanılmaz. Firefox ve Safari'de ya da 3Dconnexion'ın sürücüsü 3DxWare ile bunun yerine {{ui:workspace.spaceMouse3dx}} seçeneğini işaretleyin: 3DxWare o zaman görünümü her tarayıcıda hareket ettirir ve farenin tuşları, 3DxWare'in ayarlarında belirlenen layerling komutlarını çalıştırabilir. Görünüm her zaman yatay kalır; bu yüzden başlığı sola veya sağa eğmek görünümü hareket ettirmez.

Ayrıntılar: [Etrafta gezinme](chapter:view-and-workplane#moving-around)

### Görünümü kaydırırken tasarımım kapanıyor ve başlangıç sayfası açılıyor. Neden?

Tekerleği eğilebilen bir fare, tekerleğe hafif yandan bastığınızda tarayıcıya “Geri” gönderebilir. Orta düğmeyi basılı tuttuğunuz sürece layerling Geri komutunu yok sayar. Bir eğme veya yan düğme yine de sizi atıyorsa ayarları açın ve {{ui:workspace.controls}} altında {{ui:workspace.browserBackLeaves}} seçeneğini kapatın.

Ayrıntılar: [Etrafta gezinme](chapter:view-and-workplane#moving-around)

### Görünüm küpünde Üst'e tıklamak tüm tasarımımı döndürüyor. Neden?

Üst her zaman görünümü çalışma plakasının önü altta olacak şekilde çevirir. Arkadan veya yandan bakıyorsanız, tasarım oraya gelmek için döner. Görünümü bulunduğu dönüş açısında tutmak için ayarları açın ve {{ui:workspace.appearance}} altında {{ui:workspace.viewCubeKeepsTurn}} seçeneğini etkinleştirin: Üst ve Alt ile [[5]] ve [[6]] tuşları o zaman doğrudan aşağı veya yukarı bakar ve dönüşü en yakın çeyrek tura yuvarlayarak korur.

Ayrıntılar: [Görünüm: bakış açısı](chapter:view-and-workplane#appearance-the-view)

### Görünüm küpünün bir yüzüne tıklayınca görünüm kilitleniyor. Nasıl serbestçe döndürebilirim?

{{ui:workspace.viewCubeLocksSideView}} açıkken (varsayılan olarak kapalıdır) görünüm küpünün bir yüzüne tıklamak veya [[1]]–[[6]] tuşlarına basmak, [[Esc]], küpteki kilit simgesi ya da aynı yüze tekrar tıklayarak serbest bırakana kadar görünümü o yüzde düz tutar. Görünümü hemen serbestçe döndürmek için ayarları açın ve {{ui:workspace.appearance}} altında {{ui:workspace.viewCubeLocksSideView}} seçeneğini kapatın. Bu tarayıcıdaki tüm tasarımlar için geçerlidir.

Ayrıntılar: [Görünüm: bakış açısı](chapter:view-and-workplane#appearance-the-view)

### Aynı düzlemdeki iki yüzey neden titriyor veya iki yüzeyin hizalı olduğunu nasıl görürüm?

Ayarları açın ve {{ui:workspace.appearance}} altında {{ui:workspace.flushFaces}} seçeneğini bulun. Varsayılan olarak {{ui:workspace.flushFacesHatch}} seçilidir; bu, aynı düzlemdeki yüzeylerin titremesini önler ve seçili gövdelerin diğer tüm görünür gövdelerle çakışan düz yüzeylerini sakin çapraz taramayla işaretler (20.000'den fazla üçgene sahip çok ince ağlar atlanır). Hiç işaret olmadan sakin bir görünüm tercih ediyorsanız {{ui:workspace.flushFacesCalm}}, önceki titremeyi geri getirmek için {{ui:workspace.flushFacesFlicker}} seçeneğini seçin (ekran kartına ve tarayıcıya göre değişir).

Ayrıntılar: [Görünüm: eksen okları ve kenar çizgileri](chapter:view-and-workplane#appearance-axis-arrows-and-edge-lines)

### Ölçüler veya tutamaçlar küçük parçamı kapatıyor. Nasıl gizlerim?

[[Q]] ölçüleri, [[Shift+Q]] seçimin çevresindeki tutamaçları gizler; aynı tuş geri getirir. Bu sırada ok tuşları ve sürükleme çalışmaya devam eder, [[V]] tuşunu basılı tutunca her şey bir anlığına görünür. Izgara veya kılavuz çizgileri gibi daha fazlasını kaldırmak için görünüm çubuğundaki {{ui:detail.title}} menüsünü kullanın.

Ayrıntılar: [Ayrıntı düzeyi](chapter:view-and-workplane#ayr-nt-duezeyi)

### Ok tuşlarıyla bir şekli doğrudan dikey olarak yukarı veya aşağı nasıl taşırım?

Şekli seçin ve görünümden bağımsız olarak yükseltmek veya alçaltmak için [[Ctrl]]+[[↑]] ya da [[Ctrl]]+[[↓]] (Mac'te [[Cmd]]) tuşlarına basın. Taban tablasında bu doğrudan yukarı ve aşağı gider; yerleştirdiğiniz bir çalışma düzleminde ise o çalışma düzlemine dik yönde hareket eder. [[Ctrl]] olmadan ok tuşları şekli çalışma düzleminde taşır ve bakış yönünü izler: [[↑]] her zaman sizden uzağa taşır. Yukarıdan bakıldığında (sol üstteki görünüm küpünde “Üst”) ekran yönleriyle birebir örtüşür.

Ayrıntılar: [Klavye ile taşıma](chapter:shapes#klavye-ile-tas-ma)

### Araç panellerini veya menüleri ikinci bir monitöre taşıyabilir miyim?

Hayır. layerling yerel bir masaüstü uygulaması yerine tarayıcıda çalıştığı için tarayıcılar panelleri tarayıcı penceresinin dışına başka bir ekrana sürüklemeye izin vermez ve kötüye kullanılabildiği için açılır pencereler ile ayrı pencereleri kısıtlar; üstelik her tarayıcı bunları farklı şekilde ele alır. Etkileşimli menüleri ayrı tarayıcı pencerelerine almak, şekilleri çalışma düzlemine sürüklemeyi de bozar, klavye odağını kısayollardan uzaklaştırır ve tarayıcıya özgü hatalara yol açar. İki monitör için görünüm çubuğundaki {{ui:camera.secondView}} düğmesiyle tasarımın ikinci bir 3B görünümünü kendi penceresinde açabilirsiniz; ana pencerede ise çalışma düzlemine yer açmak için araç panelleri serbestçe taşınabilir veya daraltılabilir.

Ayrıntılar: [Kendi penceresinde ikinci bir görünüm](chapter:view-and-workplane#kendi-penceresinde-ikinci-bir-goeruenuem)

## Yapay zeka

### Bir yapay zekayı kurmanın en kolay yolu nedir?

Bilgisayarınızda çalışabilen bir yapay zekaya `https://github.com/henmedia/layerling` adresini verin ve layerling'i MCP sunucusuyla birlikte sizin için kurmasını isteyin. Bunun için Claude uygulamasının Code sekmesi, Claude Code, Codex, Antigravity veya Grok Build gibi bir program gerekir. Windows ve Mac için rehberde adımlar tek tek de yer almaktadır.

Ayrıntılar: [Yeni başlayanlar için adım adım](chapter:ai-with-mcp#step-by-step-for-beginners)

### Yapay zeka neden layerling.com adresine ulaşamıyor?

Yapay zeka ile düzenleyici arasındaki köprü yalnızca kendi bilgisayarınızda çalışan bir layerling kopyasında bulunur. layerling.com üzerinde bu köprü her zaman kapalıdır ve tarayıcıdaki bir sohbet hiçbir şey yükleyemez. Bu nedenle yapay zekanın yerel olarak başlatılmış bir layerling'e ve MCP konuşabilen bir programa ihtiyacı vardır.

Ayrıntılar: [Kurulum](chapter:ai-with-mcp#setting-up)

### Yüklenen uygulama yerel bir kopya mıdır?

layerling.com adresinden yüklediyseniz hayır: internet olmadan da başlasa, kendi penceresinde hâlâ layerling.com çalışmaktadır. Yerel bir kopyada bilgisayarınızda çalışan küçük bir sunucu vardır ve yapay zeka düzenleyiciyle onun üzerinden MCP kullanarak konuşur; web uygulamasında böyle bir sunucu yoktur. Hızlı başlatmadan sonra kendi kopyanız şu adreste çalışır: `http://127.0.0.1:3000/`.

Ayrıntılar: [Kurulum](chapter:ai-with-mcp#setting-up)

### Hangi yapay zeka çalışır ve maliyeti nedir?

MCP konuşabilen herhangi bir program; rehberde Claude, Codex, Antigravity ve Grok Build anlatılmaktadır. Bir web sitesindeki veya telefon uygulamasındaki sohbet bilgisayarınızda hiçbir şey başlatamayacağı için layerling'e ulaşamaz. layerling'in kendisi ücretsizdir. Yapay zekanın maliyeti sağlayıcısına bağlıdır: örneğin Claude uygulamasının Code sekmesi ücretli Claude planlarının bir parçasıdır.

Ayrıntılar: [Kurulum](chapter:ai-with-mcp#setting-up)

### Gemini CLI artık çalışmıyor – şimdi ne yapmalıyım?

Haziran 2026'dan beri Google kişisel hesapların Gemini CLI kullanmasına izin vermemektedir. Bunun yerine Google Antigravity'yi, uygulamasını veya komut satırı aracı `agy`'yi kullanın: proje klasöründeki layerling becerisini kendiliğinden bulur ve MCP sunucusu genel yapılandırmasına eklenir.

Ayrıntılar: [Antigravity](chapter:ai-with-mcp#antigravity)

### Kendi kopyam güncellemeleri nasıl alır?

"Start layerling" kısayoluyla başlatırsanız, MCP sunucusu da dahil olmak üzere her başlatmada en yeni sürümü indirir. Başka bir şekilde, örneğin yapay zeka tarafından `npm run dev` ile başlatıldıysa olduğu gibi kalır: bundan sonra kısayolla başlatın veya yapay zekadan layerling'i güncellemesini (`git pull` ve `npm install`) ve yeniden başlatmasını isteyin. Yeni araçları görmesi için ardından yapay zeka istemcisini yeniden başlatın. layerling hâlâ çalışırken kısayol yalnızca onu tekrar açar: önce "layerling server" penceresini kapatın. Kısayolun açtığı pencere güncelleme yapılıp yapılmadığını veya örneğin klasördeki dosyalar değiştirildiği için neden atlandığını gösterir. Sürümü olduğu gibi korumak ve güncellemeyi atlamak için layerling klasöründe no-update.txt adında boş bir dosya oluşturun; güncellemeleri tekrar almak için dosyayı silin. Sürüm notlarındaki zip dosyasına ihtiyacınız yoktur.

Ayrıntılar: [Kurulum](chapter:ai-with-mcp#setting-up)

### Yapay zeka sağlayıcısına hangi veriler gider?

Yapay zekanın okudukları: açık tasarımın nesneleri ve aldığı görünüm resimleri. Bunlar, oraya yazdığınız diğer her şey gibi yapay zeka programınızın sağlayıcısına gider. Köprünün kendisi bilgisayarınızda çalışır ve bir yapay zeka olmadan hiçbir şey dışarı çıkmaz.

Ayrıntılar: [Yapay zeka neler yapabilir](chapter:ai-with-mcp#what-the-ai-can-do)

## Bellek, hız ve geçmiş

### layerling STL dosyamla neden yavaşlıyor?

Bir STL, üçgenlerden oluşan bir ağdır ve çok büyük bir ağ düzenleyiciyi yavaşlatır, çok bellek tüketir ve kaydetmeyi yavaşlatır. layerling bunu tek bir ağda 400.000 veya tüm tasarımda bir milyon üçgenden itibaren içe aktarmadan sonra bildirir. Önce ağı sadeleştirin, yalnızca ihtiyacınız olan parçaları içe aktarın veya parçayı layerling'in kendi şekillerinden oluşturun.

Ayrıntılar: [Büyük ağlar](chapter:files-and-saving#large-meshes)

### Yüzey dokuları neden uzun sürüyor veya tasarımımı yavaşlatıyor?

{{ui:inspector.surfaceTexture}} gövdeyi yoğun bir üçgen ağına böler (en fazla 600.000 üçgen) ve her geri alma adımı bu ağın bir kopyasını bellekte tutar. Dokuyu yalnızca görünen yüzlere {{ui:inspector.surfaceFacesPick}} ile uygulayın (diğer yüzler az üçgenle kalır), daha geniş {{ui:inspector.surfaceSpacing}} veya daha düşük {{ui:inspector.surfaceDetail}} seçin ve dokuyu kesme ve yuvarlatmalardan sonra en son ekleyin. 3B görünümü akıcı tutmak için ayarlarda {{ui:workspace.fastMode}} seçeneğini açın.

Ayrıntılar: [Yüzey dokusu](chapter:shapes#yuezey-dokusu)

### Geçmişimden neden adımlar eksik?

Bunu iki şey kısaltır. {{ui:workspace.savedHistory}} ayarı, siz değiştirmediğiniz sürece tasarım başına 100 adım tutar ve daha eskileri atılır. Ayrıca bir tasarım tüm geçmişiyle kaydedilemeyecek kadar büyük olduğunda, layerling onu adımların yarısıyla, sonra tekrar yarısıyla kaydeder ve size bildirir. Tasarımın kendisi her zaman tam olarak kaydedilir.

Ayrıntılar: [Kaydedilen geçmiş](chapter:view-and-workplane#saved-history)

### Tarayıcının depolama alanı dolduğunda ne yapmalıyım?

Sekmeyi kapatmayın veya yeniden yüklemeyin: en yeni değişiklikleriniz yalnızca oradadır. Önce .lyl olarak dışa aktarmayla bir kopya alın. Düzenleyicideki kırmızı uyarıda bunun için {{ui:notice.designNotSavedSaveCopy}} düğmesi vardır: tasarımı geçmişi olmadan şu anki hâliyle indirir ve depolama alanı dolu olsa bile çalışır. Ardından yer açın: geçmiş görünümünde adımları silin, artık ihtiyacınız olmayan tasarımları kaldırın veya yedekleyip silin.

Ayrıntılar: [Tasarımlarınız, yedeğiniz](chapter:files-and-saving#your-designs-your-backup)

### Depolama alanı neredeyse boş olmasına rağmen tasarım kaydedilmiyor. Ne yapmalıyım?

Tarayıcı çoğu zaman kapandığında site verilerini silecek şekilde ayarlıdır: bu durumda çok daha fazla boş alan bildirse de layerling.com'a yalnızca yaklaşık 300 MB verir, bu sınır dolduğunda kaydetmeyi reddeder ve tüm pencereler kapandığında tasarımlarınızı da silebilir. Önce tasarımlarınızı koruyun: bunu .lyl olarak dışa aktarmayla, diğerlerini başlangıç sayfasındaki {{ui:dashboard.backupAll}} ile. Ardından sitelerin cihazınıza veri kaydetmesine izin verin (Chrome'da `chrome://settings/content/siteData` altında; bu, yüklü uygulamayı da kapsar). Yalnızca sorun bundan kaynaklanmıyorsa tarayıcı ayarlarından layerling.com site verilerini silin (Chrome'da `chrome://settings/content/all` altında), layerling'i tekrar açın ve {{ui:dashboard.restoreBackup}} ile her şeyi geri getirin. İleti geri gelirse diskte ne kadar boş alan kaldığını kontrol edin. Kırmızı uyarı, sağ üstteki okla küçük bir şeride katlanabilir ve başlık çubuğundan taşınabilir.

Ayrıntılar: [Tasarımlarınız, yedeğiniz](chapter:files-and-saving#your-designs-your-backup)

### Bir tasarım ne kadar büyük olabilir?

Tek bir sayı yoktur; tasarımın nerede saklandığına bağlıdır. Tarayıcıda sınırı layerling değil tarayıcı belirler: Chrome ve Edge bir sitenin diskin %60'ına kadarını kullanmasına izin verir; bu genellikle tüm tasarımlarınız için toplamda birçok gigabayt demektir. Tek bir tasarım, .lyl olarak veya tek parça halinde kaydedildiğinde sıkıştırılmış olarak 512 MB'a, açılmış olarak 1 GB'a kadar; içe aktarılan tek bir ağ ise yaklaşık 3,3 milyon üçgene kadar çıkabilir. Kendi sunucunuzdaki sunucu depolamasında tasarım başına 512 MB'tır. Bir tasarımı büyüten şey çoğunlukla geçmişidir, çünkü her adım kendi ağlarını saklar. Pencerenin altında, ortadaki küçük çubuk, tasarımınızın buna ne kadar yakın olduğunu gösterir: yeşilden sarı ve turuncu üzerinden kırmızıya dolar, üzerine gelince geçmişin boyutunu ve tarayıcı depolama alanının ne kadar dolu olduğunu söyler, tıklayınca da geçmişin adımlarını boyutlarıyla açar.

Ayrıntılar: [Yedekleme ve aktarma](chapter:files-and-saving#backing-up-and-passing-on)

### Tasarımım kaydedilemeyecek kadar büyük. Ne yapmalıyım?

Geçmişi ve ağları birlikte çok fazla yer kaplıyor. Sınır, sıkıştırılmadan önce düz metin olarak proje verileri için 64 MB'tır; diskteki dosya boyutu değildir, ki o sıkıştırılmış olarak 512 MB'a kadar çıkabilir. Metnin tek parça halinde tarayıcı sekmesine okunması ve nesnelere dönüştürülmesi gerekir; bu da bellekte boyutunun birkaç katını kaplar ve bilgisayarın ne kadar RAM'i olursa olsun bir sekme yalnızca birkaç GB bellek alır. layerling bunu söylemeden önce zaten daha az geçmiş adımıyla denemiştir. Geçmiş görünümünde geçmişi silin, en ağır içe aktarılan ağları sadeleştirin veya yalnızca geçerli durumla bir .lyl kaydedin. Düzenleyicideki bununla ilgili kırmızı notta {{ui:historyView.delete}} düğmesi vardır, bu nedenle bunun için geçmiş görünümünü açmanız gerekmez. İleti bir nesnenin çok büyük olduğunu söylüyorsa, tek bir ağ veya içe aktarılan bir dosya bir proje dosyasının tutabileceğinden fazladır: o zaman sorun geçmişte değildir ve yalnızca o ağı sadeleştirmek veya nesneyi çıkarmak işe yarar.

Ayrıntılar: [Yedekleme ve aktarma](chapter:files-and-saving#backing-up-and-passing-on) ve [İçe aktarılan bir ağı sadeleştirme](chapter:files-and-saving#simplifying-an-imported-mesh)

### Tarayıcının belleği tükendi. Ne yardımcı olur?

Bu, tek bir adımın tarayıcı sekmesine ayrılan bellekten daha fazlasına ihtiyaç duyduğu milyonlarca üçgenli ağlarda olur. İçe aktarılan ağların üçgenlerini {{ui:editor.tool.simplify}} ile azaltın, diğer sekmeleri kapatın ve tekrar deneyin. Kaydetme sırasında olursa daha kısa bir geçmiş de yardımcı olur. Düzenleyicideki kırmızı not bunun için {{ui:historyView.delete}} sunar.

Ayrıntılar: [Büyük ağlar](chapter:files-and-saving#large-meshes)

### Bir tasarım çok yavaş açılıyor veya hiç açılmıyor. Ne yapabilirim?

Çoğunlukla geri alma adımlarının geçmişi çok büyümüştür. Başlangıç sayfasında tasarımın menüsündeki {{ui:dashboard.openWithoutHistory}} yalnızca geçerli durumu okur; önceki adımları kalıcı olarak siler, bu nedenle onları saklamak istiyorsanız önce tasarımı yedekleyin. Yedeklemelerden alınan daha eski bir sürüm yeni bir tasarım olarak açılır.

Ayrıntılar: [Yedekleme ve aktarma](chapter:files-and-saving#backing-up-and-passing-on)

### layerling takılıyor. Hangi ayarlar yardımcı olur?

Ayarlardaki {{ui:workspace.fastMode}} gölgeleri, tüm gövdelerdeki kenar çizgilerini ve kamera ataletini kapatır ve görünümü yalnızca ekran çözünürlüğünde çizer. Tarayıcının grafik kartını kullandığını kontrol edin: `chrome://gpu` veya `edge://gpu`, WebGL yanında "Hardware accelerated" yazmalıdır. İçe aktarılan büyük ağlar diğer yaygın nedendir.

Ayrıntılar: [layerling yavaş hissettirdiğinde](chapter:view-and-workplane#when-layerling-feels-slow)

### Düzenleyici duruyor veya uzun süre hesaplama yapıyor. Beklemeli miyim, yoksa yeniden mi yüklemeliyim?

Önce bekleyin. Kesmeler, gruplar ve kenar işlemleri arka planda hesaplanır ve çalışırken {{ui:status.computing}} gösterilir; iç boşaltma gibi uzun işler bir iletiyle kendiliğinden durur ve hiçbir şeyi değiştirmez. CAD çekirdeğinin yeniden başlatılması gerektiyse ileti bunu belirtir ve yeniden yükleme gerekmez. Her değişiklik kendiliğinden kaydedildiği için yeniden yüklemek güvenlidir, tek bir istisna dışında: kırmızı {{ui:notice.designNotSavedTitle}} uyarısı görünürken önce bir .lyl dışa aktarın.

Ayrıntılar: [layerling yavaş hissettirdiğinde](chapter:view-and-workplane#when-layerling-feels-slow)

### layerling bir parçasının yüklenemediğini söylüyor. Ne yapmalıyım?

Programın bir dosyası ulaşmadı veya bilgisayarınızdaki kopyası bozuk. Saklanan tasarımlarınız bundan etkilenmez. İnternet bağlantısı varken başlangıç sayfasına dönün ve tasarımı yeniden açın: layerling bozuk dosyayı sunucudan kendisi yeniden alır. İleti kalırsa layerling'i tamamen kapatın ve birkaç dakika sonra yeniden başlatın. Bunun için tarayıcı verilerini temizlemeyin: tasarımlarınız da silinir.

Ayrıntılar: [Güncellemeler](chapter:offline-and-install#updates)

### 3B görünüm boş kalıyor veya başlatılamadığını söyleyen bir ileti çıkıyor. Ne yapmalıyım?

Tarayıcı, 3B görünümü çizen WebGL'i başlatamadı. Sorun tasarımınızda değil, tarayıcıda veya grafik sürücüsündedir ve saklanan tasarımlarınız silinmez. 3B içerikli diğer sekmeleri kapatıp tarayıcıyı yeniden başlatın, donanım hızlandırmayı açın, bir gizlilik ayarı veya uzantı engelliyorsa WebGL'e izin verin ve tarayıcı ile grafik sürücüsünü güncelleyin. Başka bir tarayıcı hızlı bir testtir.

Ayrıntılar: [layerling yavaş hissettirdiğinde](chapter:view-and-workplane#when-layerling-feels-slow)

## İçe aktarılan modeller

### Başka bir CAD programından geliyorum: hangi dosya türlerini içe aktarabilirim ve neler korunur?

CAD programınız dışa aktarabiliyorsa her zaman STEP içe aktarın: STEP tam CAD geometrisini (yuvarlatmalar, pahlar ve eğri yüzler doğrudan çalışır), parça adlarını, renkleri ve iç içe paketler hâlinde montajları getirir. STL, OBJ ve 3MF üçgen ağı olarak gelir (3MF ve `.mtl` ya da ZIP ile OBJ renkleri korur, dilimleyicide boyanan 3MF yüzleri boyalı kalır); teknik ağlarda tam yüzleri yeniden kurmak için {{ui:editor.tool.makeExact}} kullanın. 2B konturlar için DXF kapalı şekilleri 4 mm yükseklikte ayrı delikler ve gerçek yaylarla aktarır, SVG düzenlenebilir 4 mm eskiz gövdesi olur ve PNG/JPG resimleri eskize dönüştürülür.

Ayrıntılar: [İçe aktarma](chapter:files-and-saving#ice-aktarma)

### "Ağı sadeleştir" mi "Tam modele dönüştür" mü: hangisi?

{{ui:editor.tool.simplify}} üçgenlerin bir kısmını korur, böylece ağır bir model hafifler; yine de ağ olarak kalır. {{ui:editor.tool.makeExact}} ise düzlemlerden, silindirlerden, konilerden ve kürelerden oluşan bir modeli gerçek bir CAD gövdesi olarak yeniden oluşturur; böylece yuvarlatmalar ve pahlar temiz kenarları takip eder ve STEP dışa aktarımı gerçek yüzeyler taşır. En fazla 400.000 üçgene kadar çalışır; bir figür veya tarama ise ağ olarak kalır. Büyük bir teknik parça için önce {{ui:simplify.keepEdges}} açık olacak şekilde sadeleştirin, ardından tam modele dönüştürün.

Daha fazla bilgi: [İçe aktarılan bir ağı sadeleştirme](chapter:files-and-saving#simplifying-an-imported-mesh) ve [İçe aktarılan bir ağı tam modele dönüştürme](chapter:files-and-saving#making-an-imported-mesh-exact)

### Ağımda kesmek için çok fazla üçgen var. Bu sabit bir sınır mı?

Hayır. 250.000 üçgen, yavaş bilgisayarlar donmasın diye içe aktarılan ağların kesilmesi için yalnızca varsayılan değerdir. Tasarımınızı kaydedin, sonra iletideki sınırı yükselten düğmeye tıklayın; gruplamadan sonra hemen yeniden gruplar. {{ui:workspace.booleanTriangleLimit}} değerini ayarlarda {{ui:workspace.appearance}} altında kendiniz de 5 milyona kadar ayarlayabilirsiniz. Hızlı bir bilgisayarda 600.000 üçgenli bir ağda delik açmak birkaç saniye sürer; 2 milyonda 20 saniye veya daha fazla sürebilir ve birkaç GB bellek gerekebilir. Bu, bilgisayarınız için fazlaysa ağı önce {{ui:editor.tool.simplify}} ile küçültün.

Çoğu zaman gruplamanız hiç gerekmez: gruplamadan bıraktığınız bir delik, dışa aktarırken her gövdeden ayrı ayrı çıkarılır. Bu daha hızlıdır ve litofan gibi çok renkli bir model, gruplamanın tek gövdede birleştireceği renk katmanlarını korur. Dışa aktarma yine de uzun sürüyorsa ve gövdeler yalnızca birbirine değiyorsa, dışa aktarma penceresinde {{ui:export.keepOverlaps}} kutusunu işaretleyin.

Daha fazla bilgi: [İçe aktarılan bir ağı sadeleştirme](chapter:files-and-saving#simplifying-an-imported-mesh)

### Kesme işlemi neden başarısız oluyor veya ağım neden "su geçirmez değil"?

Bir gövde yalnızca yüzeyi kapalı olduğunda kesilebilir. İçe aktarılan bir ağda boşluklar varsa layerling parçanın adını ve açık kenar sayısını belirtir ve onu dışarıda bırakır. Küçük delikleri kendisi kapatır; daha büyük olanların modelin geldiği programda veya bir ağ onarım aracında düzeltilmesi gerekir. Baskı kontrolü hangi gövdenin açık olduğunu gösterir.

Daha fazla bilgi: [Baskıyı kontrol etme](chapter:printing#checking-the-print)

### Bir SVG'yi doğru şekilde nasıl içe aktarırım?

Bir SVG, 4 mm yüksekliğinde bir eskiz gövdesi olarak içe aktarılır ve noktaları eskiz modunda değiştirilebilir. İçe aktarmadan önce içe aktarma penceresine milimetre cinsinden genişliği yazın; bir sayı girilmezse kendi boyutunu korur. Kendiyle kesişen bir dış hat, tek çizgiyle çizilmiş beş köşeli bir yıldızın ortasında olduğu gibi, kendini örttüğü yerde bir boşlukla gelir; katı bir gövdeye dönüştürülemeyen bir şekil ise dışarıda bırakılır ve sayılır. Bu durumda çizim programında parçaları birleştirip dış hatları kapatın, ardından yeniden içe aktarın. Tam bir gövdeye dönüştürülemeyen dış hatlar SVG'yi ağ olarak içe aktarır ve düzenleyici bunu belirtir: bir ağda dolgu ayarları ve {{ui:nameTag.makeLayers}} bulunmaz. Metni önce çizim programında yollara dönüştürün: metin olarak kalan harfler okunmaz.

Daha fazla bilgi: [İçe aktarma](chapter:files-and-saving#importing)

### Çok renkli bir SVG'nin dış çizgisini veya silüetini nasıl alırım?

Çok renkli bir SVG her renk için ayrı bir gövde olarak içe aktarılır, bu nedenle dolgusu hepsi için tek seferde ayarlanamaz. Tüm parçalarını seçin ve görünüm çubuğundaki {{ui:camera.sketchFromOutline}} düğmesine tıklayın: yukarıdan görülen birleşik dış hatları tek bir yeni eskiz olur ve {{ui:sketch.finishSketch}} bunu bir gövdeye dönüştürür. Özelliklerinde {{ui:prop.sketchSilhouette}} delikleri dışarıda bırakır, {{ui:prop.sketchFill}} {{ui:prop.sketchFill.outside}} ise bunu bir dış çizgiye çevirir. Renkli parçalar olduğu gibi kalır.

Daha fazla bilgi: [Dolgu ve silüet](chapter:sketches#fill-and-silhouette)

### İçi boş bir içe aktarılmış modeli nasıl dolu hale getiririm?

Duvarlı ve içi boş olarak dışa aktarılan bir model iki yüzeyden oluşur: dış kabuk ve iç kabuk. Bunlar birbirine aittir, bu nedenle {{ui:inspector.separateParts}} onları ayırmaz. Modelin içine kutu veya küre gibi basit bir şekli, duvardan dışarı taşmadan boş iç kısmın tamamını kaplayacak şekilde yerleştirin, ikisini de seçin ve {{ui:editor.tool.group}} düğmesine tıklayın: model artık doludur.

Daha fazla bilgi: [Gruplama](chapter:solids-and-holes#grouping)

### Bir ağı pürüzsüzleştirebilir veya tek tek noktaları taşıyabilir miyim?

Hayır. layerling tam gövdeler için yapılmıştır; bu yüzden bir yüzeyi pürüzsüzleştirecek veya yontacak ya da tek tek noktaları sürükleyecek bir araç yoktur. Bir taramayı veya figürü içe aktarmadan önce MeshLab ya da Blender'da pürüzsüzleştirin. Bir parçanın belli bir yerini yine de burada onarabilirsiniz: {{ui:editor.tool.deleteFace}}, tam yüzeyleri olan bir gövdeden bir çıkıntıyı veya yuvarlatmayı kaldırır; {{ui:faceTool.title}}, düz bir yüzeyi dışa veya içe iter; bir basamağın iki yanına birer tane konan iki küçük kutuya uygulanan {{ui:editor.tool.hull}} ise basamağı doldurur. Dışarı taşan kısmı, {{ui:inspector.hole}} olarak ayarlanmış bir şekille kesersiniz.

Daha fazla bilgi: [Yüzeyleri silme](chapter:edges-and-hollowing#deleting-faces) ve [Bir yüzeyi dışa veya içe itme](chapter:select-and-arrange#pushing-a-face-out-or-in)

## Yuvarlatmalar ve pahlar

### Bir kutunun veya plakanın köşelerini nasıl yuvarlarım?

Yeni bir parça için {{ui:library.section.basic}} bölümünden {{ui:shape.roundedBox}} şeklini veya yuvarlattığınız anda ona dönüşen bir {{ui:shape.box}} şeklini alın. Özelliklerindeki {{ui:prop.cornerFillet}} veya model üzerindeki nokta, dört dikey köşenin yarıçapını ayarlar ve boyutu değiştirdiğinizde köşeler yuvarlak kalır. {{ui:prop.topBottomFillet}} üst ve alt kenarları da yuvarlatır; düz bir plaka için 0'da bırakın. Halihazırda var olan bir gövdede onu seçin, {{ui:editor.tool.fillet}} ve ardından {{ui:edge.verticalEdges}} üzerine tıklayın, boyutu ayarlayın ve {{ui:edge.apply}} düğmesine tıklayın.

Daha fazla bilgi: [Kenarlara pah kırma ve yuvarlatma](chapter:edges-and-hollowing#chamfering-and-filleting-edges)

### Neden yuvarlatma uygulanamıyor?

Çoğunlukla yer için fazla büyüktür: komşu yüzeylere taşar ya da kenar, yarıçaptan daha keskin döner. Bir veya iki milimetre daha azı genellikle işe yarar ve keskin açılarda yuvarlatma, yarıçapının düşündürdüğünden daha fazla alana ihtiyaç duyar. Kenarlar birlikte yuvarlatılamıyorsa bir seferde daha az kenar seçin; engel olan kenar kırmızı çizilir. {{ui:edge.findLargest}} sizin için uygun boyutu arar.

Dış kenarlar için bir başka yol daha vardır: kutu veya kapsül gibi aynı dış hatta ve boyuta sahip düz bir şekil oluşturun, buna pah kırın veya yuvarlatma uygulayın, tam olarak parçanızın üzerine yerleştirin, her ikisini seçin ve {{ui:editor.tool.intersect}} düğmesine tıklayın. Yalnızca ikisinin ortak olduğu kısım kalır, böylece parçanız aynı kenarlara kavuşur. Bu yöntem yalnızca malzeme eksiltebilir.

Daha fazla bilgi: [Kenarlara pah kırma ve yuvarlatma](chapter:edges-and-hollowing#chamfering-and-filleting-edges)

### Eskizi değiştirdikten sonra yuvarlatmalarım neden kayboldu?

Eskizi {{ui:inspector.editSketch}} ile değiştirirseniz gövde yeniden oluşturulur ve yeni kenarlara sahip olur. layerling, gövde eskisi kadar kenara sahip olduğu sürece yuvarlatmaları ve pahları yine eskilerin bulunduğu yerdeki kenarlara uygular. Bir köşe fazla veya eksik olduğunda bunlar atlanır ve mesaj kaç tanesinin atlandığını belirtir. Geri al her şeyi geri getirir.

Daha fazla bilgi: [Ondan gövde oluşturma](chapter:sketches#making-a-body-from-it)

### İçe aktarılan bir modelin bazı kenarlarını neden seçemiyorum?

STL, OBJ ve 3MF yalnızca üçgenler getirir ve kenar araçları en fazla 4.000 üçgene sahip ağlar üzerinde çalışır. {{ui:editor.tool.makeExact}}, teknik bir parçayı gerçek bir CAD gövdesine dönüştürür; bu gövdede bir deliğin, yuvarlatmanın takip edebileceği tek bir yuvarlak kenarı olur. Bir STEP dosyası ise baştan itibaren tam geometri getirir.

Daha fazla bilgi: [İçe aktarılan bir ağı tam modele dönüştürme](chapter:files-and-saving#making-an-imported-mesh-exact)

### Yüzey dokusu veya yoğun ağı olan bir gövdedeki açıklıklara nasıl pah kırar ya da yuvarlatma yaparım?

{{ui:inspector.surfaceTexture}}, bir şekli {{ui:editor.tool.chamfer}} ve {{ui:editor.tool.fillet}} araçlarının 4.000 üçgen sınırını aşan yoğun bir üçgen ağa dönüştürür; {{ui:editor.tool.simplify}} ile 4.000 üçgene düşürmek ise ince olukları veya desenleri bozar. Dokuyu en son uygulayın: grubu çözün, düz tam şekli geri almak için {{ui:inspector.surfaceRemove}} ([[Alt+X]]) düğmesine tıklayın, deliklerle gruplayın, ağız kenarlarına {{ui:editor.tool.chamfer}} veya {{ui:editor.tool.fillet}} uygulayın ve en sonda {{ui:inspector.surfaceTexture}} özelliğini yeniden ekleyin ({{ui:inspector.surfaceInside}} seçeneğini kapalı bırakın ya da {{ui:inspector.surfaceFacesPick}} ile yalnızca dış duvarları seçin). İçe aktarılmış bir STL ağında ise açıklığın üst yüzeyiyle hizalı ve pah yüksekliğinde delik olarak bir {{ui:shape.cylinder}} yerleştirin, {{ui:inspector.taper}} altında {{ui:inspector.keepProportions}} seçeneğini açın, {{ui:prop.topWidth}} değerini {{ui:prop.bottomWidth}} değerinden pahın iki katı kadar geniş yapın ve gruplayarak doğrudan ağa 45° pah kesin.

Daha fazla bilgi: [Yüzey dokusu](chapter:shapes#yuezey-dokusu) ve [Kenarlara pah kırma ve yuvarlatma](chapter:edges-and-hollowing#chamfering-and-filleting-edges)

## Gruplar, delikler ve boyutlar

### Bir grubu esnettiğimde delikler neden ovalleşiyor?

Yeniden boyutlandırılan bir grup, sanki lastik üzerine çizilmiş gibi içindeki her şeyi esnetir. Grubun ayarlarında {{ui:inspector.groupResize}} altında {{ui:inspector.groupResizeKeepParts}} seçeneğini seçin: grubun boyunca uzanan parçalar esnerken delikler ve küçük parçalar boyutlarını ve daha yakın oldukları kenara olan mesafelerini korur.

Daha fazla bilgi: [Grubu yeniden boyutlandırma: delikleri ve küçük parçaları koruma](chapter:solids-and-holes#resizing-a-group-keeping-holes-and-small-parts)

### Kırlangıç kuyruğunu deliğe çevirdiğimde neden büyüyor?

Diğer yarısı içine kayabilsin diye: {{ui:shape.dovetail}} delik olduğunda her kenarda {{ui:prop.dovetailClearance}} değeri kadar büyür; bu değer başlangıçta 0,2 mm'dir. Gösterilen genişlik ve uzunluk katı gövdeninki olarak kalır. {{ui:shape.profileBar}} için de aynısı geçerlidir. Yalnızca bir yamuk istiyorsanız {{ui:prop.dovetailClearance}} değerini 0 yapın; delik katı gövdeyle tam aynı boyutta olur. Parça bir gruptaysa grubu {{ui:group.edit}} ile açın ve değiştirmek için parçayı seçin.

Daha fazla bilgi: [Kırlangıç kuyruğu](chapter:threads-and-mechanics#k-rlang-c-kuyrugu)

### Bir parçayı bölerken kırlangıç kuyruklarını nasıl döndürürüm?

Düzlemle değil, kırlangıç kuyruğu ayarlarından: {{ui:split.connectors.dovetail}} seçiliyken {{ui:split.dovetailAutoTurn}} seçeneğini kapatın ve {{ui:split.dovetailTurn}} değerini ayarlayın. 0 dilleri uzunlamasına, 90 enine yerleştirir; aradaki bir açı da onları o kadar döndürür. {{ui:split.connectorCount}} yan yana kaç dil duracağını belirler. Tüm tasarımı döndürmek işe yaramaz, çünkü otomatik yön kesim yüzeyini izler.

Daha fazlası: [Bölme](chapter:solids-and-holes#boelme)

### Bir grubu büyüttüğümde dişim neden aynı boyutta kalıyor?

Bir plakadaki ya da etrafında yuvarlak bir duvar olmayan diş, vidanın uymaya devam etmesi için boyutunu korur. Kavanoz ya da kapak gibi yuvarlak bir gövdenin duvarındaki diş ise, grubu eksene dik iki yönde eşit büyüttüğünüzde gövdeyle birlikte çap olarak büyür. Adımı aynı kalır. İki yarıyı (kavanoz ve kapak) aynı şekilde boyutlandırın, böylece birbirine uymaya devam eder. Çapı kendiniz belirlemek isterseniz grubu açın veya grubu çözün, dişi seçin ve çapı yazın. Kendi deliği olmadan doğrudan ince yuvarlak bir halkaya açılmış dişli delik de halkayla birlikte büyür.

Daha fazla bilgi: [Grubu yeniden boyutlandırma: delikleri ve küçük parçaları koruma](chapter:solids-and-holes#resizing-a-group-keeping-holes-and-small-parts)

### Diş açılmış deliğim neden yazdığım ölçüden küçük çıkıyor?

Görünümde diş açılmış deliğin üzerinde gösterilen genişlik, ağızdaki pahı da içerir ve pah dişin kendisinden daha geniştir. Oraya 97,5 mm yazarsanız adımı 2 mm olan bir diş yaklaşık 95,3 mm çıkar, adım da biraz değişir. Bunun yerine ölçüyü özellikler panelindeki {{ui:prop.diameter}} alanına, hem delik hem de ona uyan cıvata için yazın ve ikisine de {{ui:prop.pitch}} alanında aynı değeri verin. {{ui:prop.clearance}} değeri o zaman deliğe eklenir ve onu genişletir, asla daraltmaz. Diş uçları arasından ölçüldüğünde her diş açılmış delik kendi çapından dardır. Deliğin bir ucu diğerinden darsa diş koniktir; bu çoğu zaman, ölçüleri sonradan değiştirilen bir NPT boru boyutundan kalır. Özelliklerde {{ui:inspector.threadMakeStraight}} düğmesine hem delik hem de cıvata için tıklayın. {{ui:prop.clearance}} yalnızca {{ui:thread.bore}} için geçerlidir: delik olarak kullanılan {{ui:thread.rod}} boşluksuzdur. {{ui:prop.diameter}} altındaki satır her iki genişliği gösterir, {{ui:thread.counterpart}} ise boşluğu dahil uyan bir parça ekler.

Daha fazla bilgi: [3B baskı için vida dişleri](chapter:threads-and-mechanics#threads-for-3d-printing)

### Bir kenarını çektiğimde silindirim neden yuvarlak kalıyor?

Bir silindirin tek bir çapı vardır; bu nedenle {{ui:inspector.keepProportions}} açık veya kapalı olsun, her tutamaç iki tarafı birlikte değiştirir. Oval bir şekil için silindiri seçin ve özelliklerinde {{ui:inspector.makeEllipse}} düğmesine tıklayın: aynı gövde olan bir {{ui:shape.ellipse}} şekline dönüşür ve uzunluğu ile genişliğini tek tek ayarlayabilirsiniz. Pahlı, yuvarlatmalı veya duvarlı, sarılmış, dilimlenmiş ya da gruplanmış bir silindir veya zaten bir ağa dönüştürülmüş bir silindir bu şekilde değiştirilemez; bunlar için baştan {{ui:shape.ellipse}} kullanın.

Daha fazla bilgi: [Şeklin ayarları](chapter:shapes#the-shape-s-settings)

### Fare tekerleğini çevirdiğimde parçamın boyutu değişiyor. Bunu nasıl önlerim?

Bir sayı alanına tıkladıktan sonra, imleç alanın üzerinde olduğu sürece fare tekerleği sayıyı değiştirir; [[Ctrl]] ile küçük adımlarla. Yazdıktan sonra boş bir yere tıklayın, alan artık tepki vermez. Boyutu kalıcı olarak korumak için parçayı seçin ve ayarların üstündeki kalkana ({{ui:contextMenu.lockShape}}) tıklayın ya da [[Ctrl]]+[[Shift]]+[[L]] tuşlarına basın: parça yine taşınabilir, döndürülebilir ve gruplanabilir, ama boyutunu korur. Aynı tıklama veya kısayol kilidi açar. Düzenleyicinin hiçbir yerinde [[Ctrl]] (Mac'te [[Cmd]]) tuşunu basılı tutup fare tekerleğini çevirmek tarayıcı sayfasını yakınlaştırmaz; sayfanın kendisini yakınlaştırmak için [[Ctrl]]+[[+]], [[Ctrl]]+[[−]] ve [[Ctrl]]+[[0]] tuşlarını kullanın.

Daha fazla bilgi: [Seçme](chapter:select-and-arrange#selecting)

### Gruplama neden başarısız oluyor veya sonuçta neden boşluklar var?

Ya bir parça kapalı değildir (mesaj bunu belirtir) ya da iki parça gerçekte birbirine değmeden neredeyse birleşiyordur. Grubu çözün, parçaları tam olarak hizalayın veya bir boyutu ya da konumu biraz değiştirip tekrar gruplayın. İçe aktarılan ağları kesme sınırının üzerindeki çok yoğun ağlar hiç birleştirilmez.

Daha fazla bilgi: [Gruplama](chapter:solids-and-holes#grouping)

### Grupladığımda bir parça neden kayboldu?

Bir grupta delikler, dokundukları her katı parçayı keser. Örneğin bir delik yuvasının içinde durması gereken bir burç gibi bir parça, her şeyi tek adımda gruplarsanız o da kesilip yok olur. [[Ctrl]]+[[Shift]]+[[G]] ile grubu tekrar ayırın, önce gövdeyi delikleriyle birlikte gruplayın, ardından bu grubu o parçayla birlikte seçip tekrar gruplayın. İlk grubun delikleri o zaman yalnızca kendi içindeki parçayı keser.

Daha fazla bilgi: [Gruplama](chapter:solids-and-holes#grouping)

### Bir grubu neden çözemiyorum?

Grup veya paket kilitlidir ya da şekli kilitlidir (ayarların üstündeki asma kilit veya kalkan yanıyordur ve tutamaçların yanında bir kilit görünür). Kilidi [[Ctrl]]+[[L]] (şekil kilidi için [[Ctrl]]+[[Shift]]+[[L]]) ile açın ya da ayarlardaki veya nesne listesindeki kilit ya da kalkana tıklayın; ardından {{ui:editor.tool.ungroup}} ([[Ctrl]]+[[Shift]]+[[G]]) ve {{ui:inspector.separateParts}} yeniden çalışır.

Bir grubu bölme, ölçeklendirme veya düzenleme işlemi içindeki bir parçanın adını veren bir mesajla reddedilirse o parçanın şekli kilitlidir (nesne listesinde grubu genişlettiğinizde kalkanı görünür). Grubu seçip [[Ctrl]]+[[Shift]]+[[L]] tuşlarına basın veya kalkanına tıklayın; grup ve içindeki tüm şekil kilitli parçalar tek seferde açılır.

Daha fazla bilgi: [Gruplama](chapter:solids-and-holes#grouping)

### Bir grup içindeki tek bir parçayı nasıl değiştiririm?

Grubu seçip [[E]] tuşuna basın veya üzerine çift tıklayın. Parçalar ayrı ayrı görünür ve değiştirilebilir; bitirdiğinizde grup yeniden oluşturulur. Tüm grubun üzerine uygulanmış yuvarlatmalar ve pahlar grup yeniden oluşturulduğunda kaybolur.

Daha fazla bilgi: [Bir grubu düzenleme](chapter:solids-and-holes#editing-a-group)

### Kopyaları birbirine bağlayıp birini değiştirince hepsinin değişmesini sağlayabilir miyim?

Hayır, bu bilinçli bir tercih. layerling'de doğrudan gövdelerle çalışırsınız: ne görüyorsanız o vardır ve bir parçayı değiştirmek hiçbir zaman başka bir parçayı sizden habersiz değiştirmez. layerling parametrik bir CAD programı değildir ve olmak da istemez. Parçalar arasındaki bağlantılar neredeyse her araçta soru işaretleri doğurur (gruplardaki delikler, aynalama, yalnızca bir kopyayı yuvarlatma, dışa aktarma), layerling'i özellikle yeni başlayanlar için zorlaştırır ve yapılması ile çalışır tutulması çok büyük bir iş olurdu. Birçok kopyayı aynı anda değiştirmek için hepsini seçin: ayarlarına yazdığınız ölçü her birine uygulanır ve her biri yerinde kalır.

Daha fazla bilgi: [Birden fazla parçayı aynı anda değiştirme](chapter:select-and-arrange#birden-fazla-parcay-ayn-anda-degistirme)

### Tutamaçlarla bir parçanın boyutunu değiştirdiğimde korunan bölge neden çalışmıyor?

Korunan bölge yalnızca bir parçayı kendi çevresinde ölçekleyen ya da biçimlendiren komutlarla çalışır: {{ui:scalePercent.title}} (parçaya sağ tıklayın), germe ve daralma, burgu ya da eğim için {{ui:inspector.deformKeepingZones}}. Bir tutamacı sürüklerseniz veya bir ölçü yazarsanız layerling her zamanki gibi parçanın tamamını ölçekler ve bölgenin hiçbir etkisi olmaz. Ayrıca bölgenin parçayla örtüştüğünü ve bölgenin özelliklerinde {{ui:inspector.keepShapeZone}} seçeneğinin işaretli olduğunu kontrol edin.

Daha fazla bilgi: [Yüzdeyle ölçekleme](chapter:select-and-arrange#yuezdeyle-oelcekleme)

### Önceki bir durumdan bir parçayı nasıl geri alırım?

Geçmiş görünümünü açın, kaydırıcıyı parçanın hâlâ bulunduğu duruma getirin, parçaya tıklayın ve {{ui:historyView.bringBack}} seçeneğini seçin. Mevcut tasarıma, adında zaman bilgisiyle birlikte olduğu gibi ve bulunduğu yere bir kopyası eklenir.

Daha fazla bilgi: [Geriye bakış: geçmiş görünümü](chapter:select-and-arrange#looking-back-the-history-view)

### Artık ihtiyacım olmayan bir deliği nasıl doldururum?

Delik hâlâ bir grubun parçasıysa grubu {{ui:editor.tool.ungroup}} ile ayırın, deliği oluşturan gövdeyi silin ve geri kalanını yeniden gruplayın. Doğrudan gövdenin kendisine aitse gövdeyi seçin, {{ui:editor.tool.deleteFace}} öğesine tıklayın, [[Shift]] tuşunu basılı tutup deliğin içine tıklayarak tüm duvarını seçin, ardından [[Delete]] tuşuna basın: çevredeki yüzeyler boşluğu kapatır. Köşeli bir delikte her duvara, tabanı olan bir delikte tabana da tıklayın. İçe aktarılan bir STL, OBJ veya 3MF dosyası için önce {{ui:editor.tool.makeExact}} gerekir. layerling boşluğun kapanmadığını söylerse deliğin içine kendi katı gövdenizi yerleştirin ve ikisini gruplayın.

Daha fazla bilgi: [Yüzeyleri silme](chapter:edges-and-hollowing#yuezeyleri-silme)

### Bir üçgenin tam ortasına nasıl delik açarım?

{{ui:editor.tool.align}}, üç kenarlı bir {{ui:shape.polygon}} şeklini zaten doğal geometrik merkezine — bir milin veya vidanın ait olduğu, her üç köşeye de eşit uzaklıktaki noktaya — ortalar. Deliği {{ui:editor.tool.align}} ile sağdan sola ve önden arkaya ortaladığınızda ekstra bir kaydırma gerekmeden tam ortaya yerleşir. Bir {{ui:shape.polygon}} şeklinin üç kenarı da {{ui:prop.length}} değeri {{ui:prop.width}} çarpı 0,866 olduğunda eşit olur: 30 mm genişlikte uzunluk 25,98 mm'dir.

Daha fazla bilgi: [Şekilleri yerleştirme ve ayarlama](chapter:shapes#adding-a-shape)

### Eskiz çizgilerim neden ince ve kesikli, bunlardan neden gövde oluşmuyor?

{{ui:sketch.group.draw}} grubunda {{ui:sketch.construction}} açık: yeni çizgiler yardımcı çizgi olur, ince ve kesikli çizilir ve asla gövdenin parçası olmaz. Düğmesiyle ya da [[6]] tuşuyla (çizgi çizilmiyorken) kapatın. Çizilmiş bir çizgi, üzerine tıklayıp {{ui:sketch.makeSolid}} seçildiğinde normal çizgiye döner; birden çok çizgi için önce {{ui:sketch.select}} ile çevrelerine bir çerçeve çekin. Ardından dış hattı kapatın ve {{ui:sketch.finishSketch}} düğmesine tıklayın.

Daha fazla bilgi: [Yardımcı çizgiler](chapter:sketches#construction-lines)

### Bir eskizden oluşturulan gövde ne kadar yüksek olur ve bunu nasıl değiştiririm?

{{ui:sketch.finishSketch}} düğmesine tıklamadan önce eskizin üst çubuğunda doğrudan {{ui:sketch.extrudeHeight}} değerini ayarlayın (varsayılan 10 mm). Ardından gövdeyi seçip özelliklerinden {{ui:prop.height}} değerini de diğer şekillerde olduğu gibi değiştirebilirsiniz.

Daha fazla bilgi: [Ondan gövde oluşturma](chapter:sketches#making-a-body-from-it)

### LightBurn'deki ofset gibi bir ismin etrafına nasıl çerçeve eklerim?

Metni seçin ve ayarlarının en üstündeki {{ui:nameTag.makeLayers}} düğmesine tıklayın: harfler üstte kalır ve altlarında kendi renklerinde daha geniş katmanlar yer alır. Her katmanın harflerin ne kadar dışına taşacağını ayarlayın, **–** ile katmanları kaldırın, açıklıkları olmayan bir arka plan için {{ui:nameTag.noHoles}} seçeneğini işaretleyin ve gerekirse bir {{ui:nameTag.keyring}} ekleyin. Diğer gövdeler için {{ui:offset.sideways}} işaretli {{ui:editor.tool.offset}}, yüksekliği koruyarak yalnızca dış hattı büyütür.

Daha fazla bilgi: [Katmanlar ve isim etiketleri](chapter:text#layers-and-name-tags)

### Parçalarım arasında nasıl eşit boşluk bırakırım?

Üç veya daha fazla parça seçin, [[L]] ({{ui:editor.tool.align}}) tuşuna basın ve bir çizginin ortadaki noktasının yanında bulunan, her iki yanında çubuk olan daha geniş noktaya tıklayın. Parçalar farklı boyutlarda olsa bile komşu kenarlar arasındaki boşluk her yerde aynı olur; ilk ve son parça yerlerinde kalır. Üzerinde durdukları düz kutu da seçiliyse ve o yönde hepsinden daha uzunsa, kutunun kenarlarına olan boşluk da eşitlenir. Tek bir parçayı girdiğiniz aralıkla tekrarlamak için {{ui:editor.tool.array}} kullanın.

Daha fazla bilgi: [Eşit boşluklar](chapter:select-and-arrange#equal-gaps)

### İçi boşaltılmış bir gövdenin tabanını duvarlarından nasıl daha kalın yaparım?

{{ui:editor.tool.hollow}} penceresinde {{ui:shell.floorOwn}} seçeneğini açın ve {{ui:shell.floorThickness}} değerini ayarlayın; örneğin 2 mm duvarların altında 4 mm. Gövdenin içi zaten boşsa gövdeyi seçip {{ui:editor.section.mirrorPattern}} grubundaki {{ui:faceTool.title}} aracını açın, tabanın iç yüzeyine tıklayın, {{ui:faceTool.direction.out}} seçeneğini seçin, {{ui:faceTool.inset}} değerini 0'da bırakın ve {{ui:faceTool.depth}} değerini ek kalınlığa ayarlayın; örneğin 2 mm duvarların altında 4 mm taban için 2 mm. Ardından {{ui:faceTool.apply}} düğmesine tıklayın. Dış boyut olduğu gibi kalır.

Daha fazla bilgi: [Bir yüzeyi dışa veya içe itme](chapter:select-and-arrange#pushing-a-face-out-or-in)

### Bir çekmece için bölmeli iç parça nasıl yaparım?

Çekmecenin içinden biraz küçük bir kutu ekleyin, {{ui:editor.tool.hollow}} aracına tıklayın ve yalnızca {{ui:shell.side.top}} yüzünü açık bırakın. {{ui:shell.extras}} bölümünü açıp {{ui:shell.dividers}} seçeneğini etkinleştirin: {{ui:shell.dividersGrid}} ile enine ve boyuna kaç tane olacağını ayarlarsınız, {{ui:shell.dividersManual}} ile her duvarı kendiniz yerleştirirsiniz; böylece gözler farklı boyutlarda olabilir. Ardından {{ui:shell.apply}} düğmesine tıklayın. Bölmeleri sonradan değiştirmek için o kutuda {{ui:editor.tool.hollow}} aracını yeniden açın.

Bunun yerine dış kutudan başlıyorsanız {{ui:shell.insert}} seçeneğini işaretleyin: bölmeler içine oturan ayrı bir tepsi olur. Bir yanı açık çekmece yalnızca bölmesiz gevşek bir tepsi alır; bölmeli bir çekmece için iç parçayı ayrı bir parça olarak basıp içine koyun.

Daha fazla bilgi: [Gövdelerin içini boşaltma](chapter:edges-and-hollowing#goevdelerin-icini-bosaltma)

### Dairesel çoğaltma kopyaları neden birbirinden bu kadar uzak?

Dairesel çoğaltma, kopyaları bir merkez etrafında döndürür ve parçadan o merkeze olan mesafe yarıçaptır. Bir dönme ekseni belirlemediğiniz sürece merkez, tablanın ortasıdır. Bu nedenle ortadan uzakta duran bir parça geniş bir daire oluşturur. Sıkı bir halka için çoğaltma ayarlarındaki {{ui:array.centerX}} ve {{ui:array.centerY}} değerlerini parçanın yanında, ondan halkanın istenen yarıçapı kadar uzakta bulunan bir noktaya ayarlayın veya çoğaltmayı açmadan önce {{ui:editor.tool.rotationPivot}} ile bu noktaya yakın bir yüzeye tıklayın.

Daha fazla bilgi: [Çoğaltmalar: sıra ve daire](chapter:select-and-arrange#patterns-row-and-circle)

### Bir parçayı ikiden fazla parçaya nasıl bölerim?

Parçayı seçin, {{ui:split.title}} penceresini açın, {{ui:split.modeSplit}} seçeneğinde kalın ve {{ui:split.pieces}} değerini 2 ile 10 arasında bir sayıya ayarlayın. Tüm kesimler eşit aralıklarla tek seferde yapılır ve her biri ayarladığınız birleştiricileri alır. Parça yazıcınız için çok büyükse bunun yerine {{ui:split.modeFit}} seçeneğini seçin: X, Y ve Z yönlerinde aynı anda keserek tablaya sığacak en az sayıda parçaya böler.

İkiden fazla parçada her kesimi elle yerleştiremezsiniz. Kendi belirlediğiniz yerlerden kesmek için {{ui:split.pieces}} değerini 2'de bırakıp bölün, ardından tekrar kesmek istediğiniz parçayı seçip bir sonraki yerden bölün.

Ayrıntılar: [Bölme](chapter:solids-and-holes#boelme)

### Bir modelin yalnızca bir kısmını, örneğin çatıyı kesmeden evin duvarlarını nasıl bölerim?

{{ui:split.title}} yalnızca seçili olanı keser ve düzlem her zaman seçimin tamamından geçer. Çatı ayrı bir nesneyse yalnızca duvarları seçip bölün; çatı bütün kalır. İkisi bir gruptaysa önce {{ui:editor.tool.ungroup}} düğmesine tıklayın.

Ev tek bir gövdeyse önce çatıyı ayırın: {{ui:split.orientation}} ayarını **Z** yapın, düzlemi çatının hemen altına taşıyın ve bölün. Ardından yalnızca alt parçayı seçip istediğiniz yerden bölün. İlk kesimi çaprazlayan ikinci bir kesim için iki yarıyı da seçin.

Yalnızca tek bir yerden kesmek için, örneğin bir figürün parmağını, kesici olarak {{ui:shape.box}} şeklini kullanın. Ekleyin, {{ui:inspector.hole}} yapın, sonra kesimin ötesindeki her şeyi ve yalnızca onu kaplayacak şekilde yerleştirip döndürün: yüzü kesme düzlemidir. Modeli ve {{ui:shape.box}} şeklini seçip {{ui:editor.tool.group}} düğmesine tıklayın. Kesilen parçayı ayrı bir parça olarak tutmak için {{ui:shape.box}} şeklini {{ui:inspector.solid}} bırakın, ikisini seçin, {{ui:editor.tool.cutOut}} düğmesine tıklayın, model {{ui:cutOut.host}} olsun, {{ui:cutOut.keepBoth}} seçeneğini açın ve {{ui:cutOut.clearance}} değerini 0 yapın.

Ayrıntılar: [Bölme](chapter:solids-and-holes#boelme)

### Bölmede hangi yarının pimleri alacağını nasıl seçerim?

{{ui:split.connectors.plugs}}, {{ui:split.connectors.lip}}, {{ui:split.connectors.dovetail}} ve {{ui:split.connectors.snaps}} ile pimler, dudak, dil veya kanatçıklar her zaman kesim düzleminin okunun arkasındaki yarıda (eksi yarıda), delikler, oyuk, oluk veya yarık ise okun gösterdiği yarıda (artı yarıda) yer alır. {{ui:split.title}} penceresinde {{ui:split.swapSides}} düğmesine tıklayarak düzlemi yerinde 180° çevirin — kesim kaymadan iki yarı rollerini değiştirir. Kırlangıç kuyruğu, eksi yarının artı yarıdan daha çok oluğa yer verdiği bir kesimde, örneğin kesimin yalnızca bir yanında kalınlaştırılmış bir parçada, rolleri kendiliğinden değiştirir; böylece her kesim dillerini korur.

Ayrıntılar: [Bölme](chapter:solids-and-holes#boelme)

### Nasıl huni veya içi boş bir koni yaparım?

Şekil kitaplığından {{ui:shape.loft}} şeklini alın ({{ui:library.section.vessels}} bölümünde). İki dış hattı da {{ui:loft.round}} yapın, alta ve üste kendi genişliklerini ve uzunluklarını verin (iki çapınız), yüksekliği ve bir {{ui:prop.loftWall}} ayarlayın, örneğin 3 mm: gövde iki ucu açık bir boruya dönüşür. {{ui:prop.loftTopWall}} üst kısma kendi duvarını verir, üstün kaydırması ve eğimi onu yana yatırır, örneğin bir dökme ağzı için, {{ui:prop.loftSegments}} ise ne kadar yuvarlak olacağını belirler.

Ayrıntılar: [Geçiş (loft)](chapter:threads-and-mechanics#gecis-loft)

### Herhangi bir gövdeye Voronoi desenini nasıl eklerim?

Gövdeyi seçin, {{ui:editor.tool.hollow}} aracına tıklayın, yönü {{ui:shell.direction.inward}} olarak bırakın ve {{ui:shell.openWall}} seçeneğini açın: Voronoi hücreleri duvarın içinden tamamen geçer. {{ui:shell.openWallCell}} ve {{ui:shell.openWallWeb}} desenin ne kadar ince olacağını belirler. Hücreler kesilemiyorsa, örneğin küçük veya yassı bir gövdede, onları küçültün. {{ui:shape.vase}} ve açılabilen {{ui:shape.egg}} şekillerinin kendi ayarlarında aynı seçenek vardır.

Desen yalnızca yüzeyde olacaksa {{ui:inspector.surfaceTexture}} aracını {{ui:surfaceTexture.cells}} deseniyle kullanın. Hücreli düz bir plaka için {{ui:shape.patties}} şeklini {{ui:patties.pattern.cells}} deseniyle kullanın; {{ui:prop.pattiesMode}} ayarı {{ui:patties.mode.pieces}} olduğunda ve şekil {{ui:inspector.hole}} yapıldığında, ikisi gruplanınca hücreleri başka bir gövdeye keser.

Ayrıntılar: [Gövdelerin içini boşaltma](chapter:edges-and-hollowing#goevdelerin-icini-bosaltma)

### Açılabilen bir yumurtaya Voronoi desenini nasıl eklerim?

Bir {{ui:shape.egg}} yerleştirin, {{ui:prop.eggParts}} altından menteşeli, vidalı, geçmeli, tıklamalı veya kırık yarımları seçin ve {{ui:editor.tool.hollow}} aracını kullanmadan doğrudan yumurtanın ayarlarından {{ui:shell.openWall}} seçeneğini açın; yarımların içi zaten boştur. Birleşim halkası, bağlantı, menteşe boğumları, dil, düz taban ve ip deliği dolu kalır; {{ui:shell.openWallSupportFree}} varsayılan olarak açıktır.

Ayrıntılar: [Yumurta](chapter:shapes#yumurta)

### Bir metni silindire sardıktan sonra nasıl değiştiririm?

Sarma, metni bir ağa dönüştürür: metin ayarları kaybolur ve metin artık düzenlenemez. Sarmayı {{ui:editor.tool.undo}} ([[Ctrl]]+[[Z]]) ile geri alın, düz metni değiştirin ve aynı çapla yeniden sarın; geçmiş görünümü daha eskiye bakmanızı sağlar. Güvenlik için sarmadan önce düz metni çoğaltın ve kopyayı gizleyin: böylece ona her zaman dönebilirsiniz.

Ayrıntılar: [Silindirin etrafına sarma](chapter:shapes#silindirin-etraf-na-sarma)

### Bir parçayı artık bulamıyorum. Nerede?

Büyük olasılıkla plakanın çok uzağında duruyor. Nesne listesini açın ({{ui:editor.tool.showOutliner}} veya [[Ctrl]]+[[Shift]]+[[O]]), parçaya tıklayın ve [[F]] tuşuna basın: görünüm, ne kadar uzakta olursa olsun ona gider. Plakaya geri getirmek için ayarlarındaki {{ui:inspector.position}} bölümünde {{ui:prop.positionX}} ve {{ui:prop.positionY}} alanlarına 0 yazın. Adının yanındaki gözün üstü çiziliyse parça yalnızca gizlidir; göze tıklayınca yeniden görünür.

Ayrıntılar: [Nesne listesi](chapter:select-and-arrange#the-object-list)

### Ölçü alanına birim veya yüzde nasıl yazılır?

Her uzunluk alanı sayıdan sonra bir birim kabul eder (`mm`, `cm`, `m`, `in` veya `"`, `ft` veya `'`, `stud`) ve bunu alanın birimine çevirir; inç kesirleri (`1 5/8 in`), birden fazla birim (`1 ft 2 in`) ve toplamlar (`1 in + 3 mm`) da çalışır. Genişlik, uzunluk, yükseklik ve çapta yüzde mevcut değere uygulanır: `50%` yarıya indirir, `110%` onda bir ekler ve `(40+10)%` de çalışır. `10+10%` gibi yüzde işaretli bir toplam, 10,1 veya 11 anlamına gelebileceği için okunmaz — bunun yerine `110%` veya `10*1.1` yazın.

Ayrıntılar: [Şekiller](chapter:shapes#seklin-ayarlar)

### Bir yazıyı ya da parçayı başka bir parçanın üstüne nasıl koyarım?

Onu seçip [[C]] tuşuna basın ya da sağ tıklayıp {{ui:contextMenu.carry}} komutunu seçin. Ardından Tinkercad'deki Cruise gibi fare imlecini takip eder ve altındaki yüzeye yatar; bu bir kutunun tabanı ya da eğimli bir yüzey de olabilir. Bir tıklama onu oraya bırakır, [[Esc]] ise olduğu yerde bırakır. {{ui:editor.tool.layFlat}} başka bir iş yapar: parçayı, tıkladığınız yüzey çalışma düzlemine oturacak şekilde döndürür.

Ayrıntılar: [Bir yüzey üzerine düz yatırma](chapter:select-and-arrange#bir-yuezey-uezerine-duez-yat-rma)

### Bir yazıyı başka bir parçaya yüzeyle aynı seviyede nasıl gömerim?

Yazıyı, gömülmesini istediğiniz derinlik kadar parçanın içine girecek ve üst yüzü yüzeyle aynı seviyede olacak şekilde yerleştirin. Yazıyı ve parçayı seçin, {{ui:editor.tool.cutOut}} düğmesine tıklayın, {{ui:cutOut.clearance}} değerini 0'da bırakın ve {{ui:cutOut.apply}} düğmesine tıklayın: parçada harflerin biçiminde bir cep oluşur, yazı da içinde yüzeyle aynı seviyede, başka bir renk verebileceğiniz ya da başka bir filamentle basabileceğiniz ayrı bir gövde olarak kalır. Bir logo ya da başka herhangi bir katı gövde de aynı şekilde çalışır.

Ayrıntılar: [Bir gövdeyi diğerinden kesip çıkarma](chapter:solids-and-holes#cutting-one-body-out-of-another)

### Tüm şekillerin ve ayarlarının bir listesi var mı?

Evet. [Şekil kataloğu (PDF)](https://layerling.com/downloads/layerling-shapes-tr.pdf) kitaplıktaki her şekli tüm ayarlarıyla listeler: başlangıç değeri, aralığı ve ne yaptığı. Her sürümde yeniden oluşturulur.

Daha fazla bilgi: [Tüm şekillere bir bakış](chapter:shapes#tuem-sekillere-bir-bak-s)

### Bir logoyu bir parçanın içine belirli bir derinliğe kadar nasıl gömerim?

Logoyu — örneğin bir eskizi veya içe aktarılmış bir SVG'yi — içine gireceği yüzeyin önüne, örneğin bir kapağın üstüne yerleştirin; ikisinin birbirine dokunması gerekmez. Önce logoyu, sonra parçayı seçin ve {{ui:editor.tool.punch}} aracına tıklayın. {{ui:punch.depthLimit}} seçeneğini seçin, {{ui:punch.depth}} değerini örneğin 1 mm olarak ayarlayın ve {{ui:punch.apply}} düğmesine tıklayın: parçada logo biçiminde düz tabanlı bir cep oluşur. Logo yerinde kalır; artık ihtiyacınız yoksa silin veya gizleyin. Cebin içine ikinci bir renkte parça oturacaksa, yerine sığması için bir {{ui:punch.clearance}} ayarlayın.

Daha fazla bilgi: [Bir dış hattı gövdeden zımbalama](chapter:solids-and-holes#bir-d-s-hatt-goevdeden-z-mbalama)

### Kesitlerinden bir gemi gövdesi veya uçak gövdesi nasıl oluştururum?

Her kesiti (posta) ayrı bir eskiz olarak çizin veya her biri tek bir dış hatta sahip SVG olarak içe aktarın. Hepsini düz yatay biçimde, gövde boyunca ait oldukları yükseklikte üst üste dizin; en fazla on iki tanesini birden seçin ve {{ui:editor.tool.loftSketches}} aracına tıklayın. Ayarlardaki {{ui:inspector.loftSmooth}} duvarları tek bir eğri halinde hepsinin içinden geçirir. Ardından gövdeyi yatırmak için bitmiş gövdeyi döndürün. Daha sonra bir kesiti değiştirmek isterseniz gövdeyi {{ui:group.edit}} ile açın.

Daha fazla bilgi: [{{ui:editor.tool.loftSketches}}](chapter:solids-and-holes#kesisim)

### Bir resmi nasıl yapboza dönüştürürüm?

Resmi referans görseli olarak düz bir plakanın üzerine yerleştirin ve kartında {{ui:referenceImage.paint}} düğmesine tıklayın. Ardından plakayı seçip {{ui:editor.tool.jigsaw}} aracına tıklayın. Renkler parçaların üzerinde kalır; birden çok renk için 3MF olarak dışa aktarın.

Daha fazla bilgi: [{{ui:editor.tool.jigsaw}}](chapter:solids-and-holes#yapboz)

### Şekil kütüphanesini yazdırabilir miyim?

Evet. [Tüm şekillere bir bakış](chapter:shapes#tuem-sekillere-bir-bak-s) bölümü kütüphanedeki tüm şekilleri bölümlerine göre resmi ve adıyla listeler. Üstündeki düğme bu sayfayı tek başına yazdırır veya PDF olarak kaydeder; çıktıda her şeklin altında kendi notlarınız için bir çizgi yer alır.

Daha fazla bilgi: [Tüm şekillere bir bakış](chapter:shapes#tuem-sekillere-bir-bak-s)

### Vidalı iki parçanın sıkıldığında hizalanmasını nasıl sağlarım?

Her iki parçayı çalışma düzleminde sıkıldığında durmaları gereken konuma, işaretleri hizalı ve alın yüzeyleri temas halinde olacak şekilde yerleştirin. İki parçayı birden seçip özellikler panelinden, bağlam menüsünden veya komut aramadan {{ui:inspector.matchThreads}} komutunu çalıştırın: layerling bir dişteki {{ui:prop.threadStartAngle}} değerini, boşluk alındığında yük taşıyan yanaklar temizce temas edecek şekilde ayarlar. Kısa bir deneme baskısından sonra basılan yüzeyler veya fil ayağı durma noktasını biraz kaydırırsa {{ui:prop.threadStartAngle}} değerini kalan derece kadar ince ayarlayın.

Daha fazla bilgi: [3B baskı için vida dişleri](chapter:threads-and-mechanics#threads-for-3d-printing)

## Yazdırma ve dışa aktarma

### STL, 3MF, OBJ veya STEP: hangisi?

Yazıcı için 3MF veya STL. 3MF her gövdeyi adı ve rengiyle bir parça olarak korur; STL ise tek renkte tek bir ağdır. OBJ de renkleri taşır. STEP ise diğer CAD programları içindir: yuvarlatmalar ve pahlarla birlikte tam geometriyi saklar.

Daha fazla bilgi: [Dışa aktarma](chapter:files-and-saving#exporting)

### STL dosyam neden on kat büyük veya küçük?

STL dosyasında birim yoktur, yalnızca sayılar vardır. layerling bunları milimetre olarak yazar. Onları santimetre olarak okuyan bir program modeli on kat büyük gösterir. O programda içe aktarırken milimetreyi seçin veya birimini belirten 3MF olarak dışa aktarın. 3MF de büyükse layerling'deki birimi kontrol edin: {{ui:workspace.title}} altında {{ui:scale.centimeters}} seçiliyken 10, 100 mm demektir. Bir program sayıları inç olarak okursa model 25,4 kat fazla büyük görünür: 3,5 inç (88,9 mm) yüksekliğindeki bir parça yaklaşık 90 inç olarak gelir. Orada da milimetreyi seçin.

Daha fazla bilgi: [Dışa aktarma](chapter:files-and-saving#exporting)

### 3MF dosyam dilimleyicide tek plakada açılıyor. Her parça için bir plakayı nasıl alırım?

layerling'in 3MF dosyası kendi plakalarını taşımaz: Bambu Studio ve OrcaSlicer bir 3MF'teki plakaları yalnızca proje ayarlarıyla birlikte okur, bu ayarlar da kendi yazıcı, filament ve işlem profillerinizin yerine geçeceği için dışa aktarma bunları dosyaya koymaz. Dosyayı açtıktan sonra dilimleyicide **Arrange** (A) tuşuna basın: tablanın çoğunu kaplayan parçalar plaka başına bir tane yerleşir. Ya da dışa aktarırken {{ui:export.plates}} altında {{ui:export.platesEach}} seçeneğini seçin: tabla başına bir 3MF içeren bir ZIP ya da {{ui:export.saveToShared}} ile sunucu klasöründe ayrı dosyalar alırsınız.

Daha fazla bilgi: [Dışa aktarma](chapter:files-and-saving#exporting)

### Yazıcımın tablasından daha büyük bir şey tasarlayabilir miyim?

Evet: {{ui:workspace.title}} penceresinde, {{ui:workspace.workplane}} bölümündeki {{ui:workspace.size}} listesi 2000 × 2000 mm'ye kadar çıkar; {{ui:workspace.width}} ve {{ui:workspace.length}} alanlarına ise en fazla 5000 mm yazabilirsiniz. Yazdırmak için önce başlangıç sayfasında tasarımın menüsündeki {{ui:dashboard.openCopy}} ile bir kopya oluşturun, çünkü sonraki adımlar parçaları birbirinden ayırır. Kopyada aynı yerdeki {{ui:workspace.printer}} listesinden yazıcınızı seçin: her baskı tablası o zaman yazıcınızın tablası kadar olur. Çok büyük bir parçayı seçip {{ui:editor.tool.split}} aracındaki {{ui:split.modeFit}} seçeneğiyle bölün. Ardından hiçbir şey seçili değilken {{ui:editor.tool.buildPlates}} düğmesine, sonra çubuktaki {{ui:plates.arrange}} düğmesine tıklayın; bir tablaya sığmayan olduğu yerde kalır, [[D]] ise havada duran seçili parçaları aşağı indirir.

Daha fazla bilgi: [Baskı tablaları](chapter:view-and-workplane#bask-tablalar)

### Renklerim dilimleyiciye nasıl aktarılır?

3MF olarak dışa aktarın. Her gövde rengini korur ve birden fazla renkte boyanmış bir gövde boyayı yüzeylerinde taşır. Bambu Studio ve OrcaSlicer, açılışta renklerin filamentlerinize nasıl eşleneceğini sorar. Her gövde kendi rengindeki filamentle gelir ve bunu dilimleyicide değiştirebilirsiniz; birden fazla renge sahip bir gövdenin yüzeyleri de kendi filamentleriyle boyanmış olur, böylece OrcaSlicer ve onun üzerine kurulu dilimleyiciler bu renkleri de alır. Dışa aktarma penceresi renkleri {{ui:export.colors.title}} altında, dilimleyicinin onları 1, 2, 3 … filamentlerine atadığı sırayla listeler: baskıda renkler yer değiştirmiş çıkarsa her numaranın hangi filamenti aldığını kontrol edin. Birbirine neredeyse benzeyen iki renk yine de iki ayrı filament olur; {{ui:export.colors.merge}} bunları tek bir renk yapar.
Diğer herhangi iki renk ise {{ui:export.colors.combine}} altında birleştirilir: kaldırılacak rengi ve dönüşeceği rengi seçin. Bu işlem, hemen her yerinin üzerini boyadığınız ancak son birkaç küçük lekesi hâlâ kendi başına bir filament oluşturan bir rengi de temizler.
3MF'yi zaten açık olan bir Bambu Studio projesine mi içe aktarıyorsunuz? O zaman Bambu Studio projenin filamentlerini korur ve boyalı yüzleri dosyadaki numaralarla boyar: dosyada filament 2 olan pembe, projenin filament 2'sine gelir. Bu yüzden dışa aktarma penceresinde her renk için yazıcınızda bulunduğu filamentin numarasını seçin. Tasarım bu numaraları saklar; hiçbir rengin almadığı bir numara dosyada kullanılmayan bir filament olur ve {{ui:export.colors.renumber}} renkleri yeniden sırasına koyar.

Creality Print gibi dilimleyiciniz ayrı gövdelerin renklerini devralmıyorsa tüm parçaları seçin, {{ui:editor.tool.group}} düğmesine tıklayın, {{ui:inspector.multicolor}} seçeneğini açın ([[Shift+M]]) ve 3MF'yi yeniden dışa aktarın. Düz renk katmanları üst üste duruyorsa, onları ayrı gövdeler veya paket olarak bırakın: bir grupta renk, dilimleyicide alttaki katmanlara sızabilir. STL hiçbir zaman renk taşımaz; PrusaSlicer 2.9 boyalı 3MF renklerini okur (en fazla 15 renk), Cura ise 3MF renklerini yok sayar ve katman yüksekliğine göre renk değişimi ya da renk başına ayrı dosyalar gerektirir.

Daha fazla bilgi: [Birden fazla renkte boyama](chapter:shapes#painting-in-several-colours)

### TPU ve PETG gibi iki malzemeyi birbirini tutacak şekilde nasıl yazdırırım?

Dilimleyicide **beam interlocking** (kirişli kenetleme) seçeneğini açın: iki filamentin birbirine değdiği yerde birinin kirişlerini diğerinin içine yazdırır ve yönlerini birkaç katmanda bir değiştirir. OrcaSlicer, Bambu Studio ve PrusaSlicer 2.9'da vardır; varsayılan olarak kapalıdır. layerling'den bunun için boşluksuz değen iki gövde gerekir: parçayı {{ui:editor.tool.split}} ile bölün ({{ui:split.connectors}}: {{ui:split.connectors.none}}), her yarıya kendi rengini verin ve 3MF olarak dışa aktarın. Dilimleyicide ikisini tek bir nesnenin parçaları olarak tutun. Modelin kendisi de tutsun istiyorsanız bunun yerine {{ui:split.connectors.dovetail}} seçin, {{ui:split.connectorClearance}} değerini 0 yapın ve {{ui:split.dovetailChamfers}} seçeneğini kapatın. Önce küçük bir deneme parçası yazdırın, çünkü her malzeme çifti aynı ölçüde iyi tutmaz.

Daha fazla bilgi: [Bölme](chapter:solids-and-holes#boelme)

### Parçalarım birbirine geçmiyor. Ne kadar boşluk payına ihtiyaçları var?

Yazıcıya bağlı olarak genellikle 0,2 ila 0,4 mm. Uyum testi bunu ölçer: yedi delikli küçük plakayı yazdırın, pimin hâlâ içinde dönebildiği en sıkı deliği bulun ve bu değeri yazıcınızın boşluk payı olarak girin. Yeni kapaklar, kırlangıç kuyruğu geçmeler ve vidalı dişler bu değerden başlar. Parçalar tasarımınızda zaten iç içeyse {{ui:editor.tool.clearance}} listesinde çifti seçip {{ui:fitPiece.make}} düğmesine tıklayın: yalnızca uyması gereken yer, önce yazdıracağınız iki küçük parça olarak çıkar.

Daha fazla bilgi: [Yazıcınızın boşluk payı: uyum testi](chapter:printing#your-printer-s-play-the-fit-test)

### Yapı bloklarım çok sıkı ya da çok gevşek oturuyor. Doğru geçmeyi nasıl bulurum?

Bir blok seçin ve ayarlarında {{ui:workspace.fitTestMake}} düğmesine tıklayın. Tablaya on iki küçük blok konur; her birinin geçmesi farklıdır ve değeri ön yüzünde yazar. Bunları yazdırın ve elinizdeki bloklarda deneyin. En iyi tutan bloğun sayısını bir bloğun {{ui:brick.play}} alanına girin ve {{ui:brick.playForAll}} düğmesine tıklayın: tasarımdaki tüm bloklar bu geçmeyi alır, yeni bloklar da bununla başlar. Kilitli bloklar ve gruplardaki bloklar kendi değerini korur. Alt tarafta başka bir değer daha iyi tutuyorsa {{ui:brick.playUnderOwn}} seçeneğini açın ve değeri {{ui:brick.playTubes}} / {{ui:brick.playPins}} altına girin. Yalnızca kenarının çıkıntılara oturduğu yerlerde bloklar çıkıyorsa {{ui:brick.wall}} değerini artırın.

Daha fazla bilgi: [Yapı blokları](chapter:shapes#yap-bloklar)

### Cıvatam basılan somuna uyuyor ama diş açılmış deliğe uymuyor. Neden?

{{ui:thread.bore}}, {{ui:thread.nut}} ile aynı şekilde kesilir ama kendi ayarları vardır ve somununkileri almaz. En kolayı: uyan somunu çoğaltın, {{ui:inspector.threadRole}} alanını {{ui:thread.bore}} yapın; {{ui:prop.clearance}} ve eksenel boşluk korunur, ardından uzunluğu ayarlayın. Sonra parçada {{ui:editor.tool.ungroup}} seçin, eski dişi bununla değiştirin ve yeniden {{ui:editor.tool.group}} yapın. Kalın bir parçadan geçen diş, somundakinden uzundur ve daha zor döner; hâlâ takılıyorsa {{ui:prop.clearance}} değerine 0,1 mm ekleyin.

Daha fazla bilgi: [3B baskı için vida dişleri](chapter:threads-and-mechanics#threads-for-3d-printing)

### Hareketli parçaları yazdırmadan önce kontrol edebilir miyim?

layerling hareket, mafsal veya akış simülasyonu yapmaz, ama parçaları konum konum kontrol edebilirsiniz. {{ui:editor.tool.clearance}}, her çift için parçaların çakışıp çakışmadığını, birbirine değip değmediğini veya fazla sıkı olup olmadığını gösterir. Dönen bir parçada {{ui:editor.tool.rotationPivot}} ile pivotu eksenin üzerine koyun, {{ui:inspector.rotation}} altına bir açı yazın ve yeniden kontrol edin. Bu yolla yalnızca denediğiniz konumlardaki çarpışmaları bulursunuz.

Daha fazla bilgi: [Boşluk kontrolü](chapter:measuring-and-notes#bosluk-kontrolue), [Döndürme ve pivotu ayarlama](chapter:select-and-arrange#doenduerme-ve-pivotu-ayarlama)

### Yazdırmadan önce bir kapağın kutusuna uyup uymadığını nasıl kontrol ederim?

Kapağı veya kutusunu seçin ve {{ui:editor.tool.clearance}} aracına tıklayın. {{ui:editor.tool.lid}} ile yapılan bir kapak, kutunun yanında dursa bile kendi satırını alır: kontrol onu kutunun üzerinde kapalı varsayar ve yanındaki en dar boşluğu gösterir. Kapak yerine oturmuyorsa engel olan kısım kırmızı görünür. Boşluk fazla darsa, kapağı {{ui:lid.gap}} için daha büyük bir değerle yeniden yapın. Vidalı, bayonet, sürgülü, menteşeli, mandallı, bağlı veya bölünmüş kapaklar listede {{ui:clearance.kind.unchecked}} olarak görünür; bunlar için küçük bir deneme çifti yazdırın.

Daha fazla bilgi: [Boşluk kontrolü](chapter:measuring-and-notes#bosluk-kontrolue)


### Kutuyu değiştirdikten sonra kapağı nasıl değiştiririm?

Kutuyu veya içinde bulunduğu grubu seçip {{ui:editor.tool.lid}} aracını yeniden açın: panel mevcut kapağın ayarlarıyla başlar. İstediğiniz ayarı, örneğin {{ui:lid.slideSide}} seçeneğini değiştirin ve {{ui:lid.apply}} düğmesine basın: kapak yerinde güncellenir, delikler ve diğer parçalar korunur ve ikinci bir kapak oluşturulmaz. Yalnızca kutunun kendi grubunu çözerseniz yeni bir kapak yapılır.

Daha fazla bilgi: [Açık bir gövde için kapak](chapter:edges-and-hollowing#ac-k-bir-goevde-icin-kapak)

### Kapak menteşeleri ve mandalları: hangisini seçmeliyim?

{{ui:lid.hingeStyle}} altındaki menteşelerde {{ui:lid.hingeStyle.outside}} en geniş açılır ve pimsiz {{ui:lid.hingeSnap}} klipsleri ile bölünmüş kapakları destekler, {{ui:lid.hingeStyle.flush}} mafsalları duvara gömer (yaklaşık 140° açılır) ve {{ui:lid.hingeStyle.pivot}} gömme kapağı yan pimler üzerinde döndürür (yaklaşık 95°). Küçük bir kutuda {{ui:lid.hingeDots}}, kırılabilecek bir pim gerektirmez: iki çıkıntı kapağa tık diye oturur. {{ui:lid.latchStyle}} altındaki mandallarda {{ui:lid.latchStyle.draw}} en sıkı çeker ({{ui:lid.gasket}} ile en iyisidir), {{ui:lid.latchStyle.snap}} ayrı parça olmadan doğrudan kapakta basılır ve klips mandallar da {{ui:lid.latchInPlace}} ile yerinde basılabilir. PLA ile basıyor ve kutuyu sık açıyorsanız plastiği esnetmeyen {{ui:lid.latchStyle.turn}}, {{ui:lid.latchStyle.bolt}}, {{ui:lid.latchStyle.slider}} veya {{ui:lid.latchStyle.hook}} seçin.

Ayrıntılar: [Açık bir gövde için kapak](chapter:edges-and-hollowing#ac-k-bir-goevde-icin-kapak)

### layerling neden bir parçanın yazıcıya sığmadığını söylüyor?

Parça, baskı tablasının kenarından dışarı taşıyor veya seçtiğiniz yazıcının basabileceğinden daha yüksektir. Bu yalnızca bir uyarıdır ve kapatılabilir. Ayarlardan yazıcınızı seçin veya çok büyük bir parçayı {{ui:editor.tool.split}} ile bölün. Mesajı istemiyorsanız içindeki {{ui:status.bedOverhangOff}} düğmesine tıklayın.

Daha fazla bilgi: [Bir şey sığmadığında](chapter:printing#when-something-does-not-fit)

### Bir Gridfinity taban plakasını çekmeceme ve yazıcıma göre nasıl uyarlayıp bölerim?

{{ui:workspace.title}} içinde yazıcınızı seçin, {{ui:prop.gridfinityLargePlate}} seçeneğini açın (16 × 16 birime kadar) ve çekmecenin iç ölçülerini {{ui:prop.gridfinityDrawerWidth}} ile {{ui:prop.gridfinityDrawerDepth}} alanlarına girin: layerling çekmeceyi 42 mm tam birimler ve 0,5 mm boşluk düşülmüş dolu kenarla doldurur. Ardından {{ui:inspector.gridfinitySplit}} düğmesine tıklayarak plakayı hücre çizgilerinden baskı tablasına sığan en az parçaya bölün; parçalar {{ui:prop.gridfinitySwallowtail}} kamaları, {{ui:prop.gridfinityClipNotches}} klipsleri veya ayrı parça gerektirmeyen {{ui:prop.gridfinityPuzzle}} tırnaklarıyla birleşir. Her parçayı kendi tablasına yerleştirmek için {{ui:inspector.gridfinitySplitOwnPlates}}, sunulduğunda {{ui:inspector.gridfinitySplitStaggered}} veya {{ui:inspector.gridfinitySplitStrips}} seçeneklerini de işaretleyin.

Ayrıntılar: [Gridfinity](chapter:threads-and-mechanics#gridfinity)

### Baskının yan tarafındaki delikler neden üstten sarkar?

Yatay duran bir deliğin üst kısmının köprülenmesi gerekir ve filament orada sarkar. Üstü sivri olan bir delik bunu önler, çünkü her katman bir altındakinin üzerine oturur. Tek bir delik için {{ui:shape.teardrop}} şeklini ekleyin, onu delik yapın ve parçayla gruplayın. Çok sayıda delik için {{ui:holePattern.title}} aracını açın ve {{ui:holePattern.form}} olarak {{ui:holePattern.form.teardrop}} seçeneğini seçin.

Daha fazla bilgi: [Gözyaşı damlası delik](chapter:threads-and-mechanics#teardrop-hole)

### İnce bir pimi veya vida deliğini nasıl daha sağlam hale getiririm?

İnce bir pim genellikle parçayla birleştiği yerden kırılır, çünkü dilimleyicinin duvarları orada biter ve yalnızca dolgu devam eder. Parçanın içindeki çok dar yarıklar buna yardımcı olur: dilimleyici bunların etrafına fazladan duvarlar örer ve dışarıdan hiçbir şey görünmez. Bir pim için 0,3 mm kalınlığında iki {{ui:shape.box}} şekli ekleyin, bunları pimin ortasında çaprazlayın ve yaklaşık 10 mm yukarı pimin içine, aynı mesafe kadar da aşağı parçanın içine uzanmalarını sağlayın. İkisini de delik yapın ve pim ile parça ile birlikte gruplayın. Bir vida deliği için etrafına 0,3 mm duvar kalınlığında bir {{ui:shape.tube}} yerleştirin, onu da delik yapıp gruplayın. Yarık ile dış yüzey veya vida deliği arasında yaklaşık 0,8 mm malzeme bırakın; bu, 0,4 mm nozulun iki çizgisine karşılık gelir. Yarıklar içeride kapalı kalmalıdır: her yüzeyden en az 1 mm önce bitirin, çünkü baştan sona geçen bir boru parçadan gevşek bir burç kesip çıkarır. Bir yarığın ne kadar geniş olması gerektiği dilimleyiciye ve nozula bağlıdır, bu yüzden önce katman önizlemesine bakın. Orada ek duvarlar görünmüyorsa yarıkları biraz daha genişletin.

Daha fazla bilgi: [Gruplama](chapter:solids-and-holes#grouping)

### Kalıp aracı neden ters açı (undercut) uyarısı veriyor ve ne yapabilirim?

Ters açı, modelin ayırma çizgisinin üstünde altından daha geniş olduğu yerdir; bu yüzden sert döküm sert kalıptan çıkmaz. {{ui:editor.tool.mold}} ters açıları kırmızıya boyar ve {{ui:mold.direction.auto}} en az ters açılı açılma yönünü seçer ({{ui:mold.direction.free}} ile serbestçe de eğebilirsiniz). {{ui:mold.kind.twoPart}} yine kilitleniyorsa {{ui:mold.parting}} çizgisini en geniş yere kaydırın, modeli çevirin, her yanda oyuk varsa {{ui:mold.pieces.four}} seçeneğine geçin veya esnek bir silikon kalıp ({{ui:mold.kind.box}} ya da {{ui:mold.kind.skin}}) seçin.

Ayrıntılar: [Kalıplar ve pres kalıpları](chapter:edges-and-hollowing#kal-plar-ve-pres-kal-plar)

## layerling hakkında

### layerling nasıl geliştiriliyor ve maliyeti nedir?

layerling her gün, tam zamanlı olarak, yapay zekâ ajanlarıyla birlikte geliştiriliyor. Bir ajan bir değişiklik yapar, diğer ajanlar onu bağımsız olarak inceler, hata bulmaya çalışır ve test eder, sonra düzeltilmek üzere ilk ajana geri döner. Bu, birçok tur boyunca gider gelir ve her tur uzun sürer, çünkü bir şey yayına çıkmadan önce her adım düzgünce kontrol edilir. Başkalarının layerling'e kattığı modüller de tamamen aynı kontrollerden geçer; kullanıcıların bildirimleri ve pull request'leri de öyle: hepsi üzerinde yapay zekâ çalışır.

layerling ücretsizdir, hesap gerektirmez ve ücretsiz kalacaktır. Ama onu yapmak ücretsiz değil: arkasındaki yapay zekâ ajanları her ay çok para tutuyor ve layerling, aynı zamanda geçimini de sağlaması gereken tam zamanlı bir iş. [Küçük bir bağış](support:) bunların hepsini karşılamaya yardımcı olur: yapay zekâ çalışmasını, sunucuyu ve geliştiricinin zamanını.

Daha fazla bilgi: [Kendiniz çalıştırma](chapter:offline-and-install#running-it-yourself)

### layerling ücretsiz mi ve onunla tasarladıklarımı satabilir miyim?

layerling, AGPL-3.0 lisansı altında sunulan ücretsiz ve hesap gerektirmeyen bir yazılımdır. Lisans programın kendisiyle ilgilidir: layerling'i değiştiren ve başkalarına bir ağ üzerinden sunan herkes kaynak kodunu da sunmak zorundadır. Yaptığınız modeller için hiçbir koşul koymaz. İçe aktardığınız yazı tipleri ve modeller kendi lisanslarını korur.

Projeyi desteklemek isterseniz [küçük bir bağış](support:) sunucu ve geliştirme masraflarına yardımcı olur. Tamamen gönüllüdür ve layerling'deki hiçbir şey buna bağlı değildir.

Daha fazla bilgi: [Kendiniz çalıştırma](chapter:offline-and-install#running-it-yourself)

### layerling'i bir okul sınıfıyla kullanabilir miyim?

Evet. layerling.com üzerinde veya çevrimdışı uygulama olarak yüklendiğinde bir sınıf hesap veya oturum açma gerektirmeden hemen başlayabilir; {{ui:workspace.simpleMode}} (`?mode=simple`) daha küçük öğrenciler için araç çubuğunu sadeleştirir, {{ui:workspace.classicLook}} Tinkercad'in ızgarasını ve aydınlatmasını sunar, başlangıç `.lyl` dosyaları ise adım adım [notlar](chapter:measuring-and-notes#notes) ve [{{ui:editor.attachments}}](chapter:files-and-saving#attachments) taşıyabilir. layerling'i okul ağında veya bir bulut sunucusunda kendiniz barındırırsanız, `LAYERLING_NEW_DESIGNS_ON_SERVER=always` ile birlikte `LAYERLING_SHARED_PROJECTS_DIR` tüm tasarımları sunucuda tutar, öğrenciler şablonları {{ui:dashboard.openCopy}} ile açabilir ve Basic Auth veya okul SSO'su arkasındaki `LAYERLING_USER_HEADER` her öğrenciyi sunucuda kendi `.users/<user>/` klasörüne ayırır.
`LAYERLING_TEACHERS` ile orada adı geçen öğretmenler ayrıca bir {{ui:shared.studentsFolder}} klasörü görür ve her öğrencinin tasarımını, öğrencinin dosyasını değiştirmeden kopya olarak açar.

Daha fazla bilgi: [layerling'i okullarda ve sınıflarda kullanma](chapter:offline-and-install#using-layerling-in-schools-and-classes)

### Nasıl hata bildiririm veya bir şey talep ederim?

Alt bilgideki {{ui:editor.bugReport}}, tasarımı ve sürüm, web adresi ile tarayıcı hakkında kısa bir metni içeren bir ZIP dosyası kaydeder; kendi kopyanızı kullanıyorsanız onun web adresi dışında içinde kişisel hiçbir bilgi yoktur. Bunu forumda veya GitHub üzerindeki tartışmalarda ekleyin. Her ikisinde de sorular ve istekler memnuniyetle karşılanır.

Daha fazla bilgi: [Hata bildirme](chapter:files-and-saving#reporting-a-bug) ve [Yardım ve geri bildirim](chapter:offline-and-install#help-and-feedback)

### layerling logosunu nereden indirebilirim?

Simge, açık ve koyu zeminler için yazı logosu ve uygulama simgesi [logo sayfasında](/logos.html?lang=tr) SVG, saydam PNG ve tek bir ZIP arşivi olarak bulunur. Bunları layerling hakkındaki videolarda, öğreticilerde, yazılarda veya forum iletilerinde rahatça kullanabilirsiniz. Aynı sayfada, örneğin MakerWorld için profil afişleri ve model fotoğraflarının köşesi için “Made in layerling.com” rozetleri de var.

Daha fazla bilgi: [Yardım ve geri bildirim](chapter:offline-and-install#help-and-feedback)
