---
title: Görünüm ve çalışma düzlemi
summary: Sahnede gezinme, karşıdan bakma ve istediğiniz herhangi bir yüzeye yeni şekiller yerleştirme.
---

## Sahnede gezinme

Fare ile:

| Ne yaparsınız | Ne olur |
| --- | --- |
| sağ tuşla sürükleme | görünümü döndürür |
| sağ tuşa tıklama | bir gövde üzerinde en sık kullanılan komutların yer aldığı bir menü açar: çoğalt, delik veya katı, grupla, gizle, kilitle, sil ve daha fazlası; boş alanda Yapıştır ve Tümünü seç |
| orta tuşla sürükleme | görünümü kaydırır |
| fare tekerleği | yakınlaştırır ve uzaklaştırır |
| [[Ctrl]] / [[Cmd]] tuşunu basılı tutup sol tuşla sürükleme | görünümü de kaydırır (MacBook izleme dörtgeninde: [[Cmd]] tuşunu basılı tutun, basıp sürükleyin); Mac'te Control tuşunu basılı tutmak ise Control-tıklama Mac'in sağ tıklaması olduğu için görünümü döndürür |
| boş çalışma düzlemine veya plakanın yanına çift tıklama | görünümü o nokta ortaya gelecek şekilde taşır; ardından görünüm bu noktanın etrafında döner |
| sağ tıklama, ardından {{ui:contextMenu.centreView}} | görünümü bir gövde veya çalışma düzlemi üzerindeki imlecin altındaki nokta ortaya gelecek şekilde taşır; ardından görünüm bu noktanın etrafında döner |

Bunlar layerling'in kendi fare düğmeleridir; ayarlardaki {{ui:workspace.mouseScheme}} ile bunları Fusion, SolidWorks veya dilimleyicinizdeki düzene geçirirsiniz (aşağıya bakın).

Fare tekerleğinin ne kadar hızlı yakınlaştıracağı ayarlarda, {{ui:workspace.controls}} altında bulunan {{ui:workspace.zoomSpeed}} ile belirlenir: 1 ile 14 arasında, başlangıçta 5 olan bir kaydırıcı. Bu ayar tekerleği, izleme dörtgenini, dokunmatik ekranda iki parmakla yakınlaştırmayı ve sürükleyerek yakınlaştırmayı etkiler; düğmeler ile [[+]] ve [[−]] tuşları her zaman aynı küçük adımlarla yakınlaştırır. Fare tekerleğinin bir kademesi her tarayıcıda aynı ölçüde yakınlaştırır; izleme dörtgeni ise parmağınızı ne kadar kaydırdığınıza bağlı olarak yakınlaştırır. Altındaki {{ui:workspace.panSpeed}}, görünümü kaydırırken farenin görünümü ne kadar hızlı takip edeceğini belirleyen 1 ile 9 arasında bir kaydırıcıdır: başlangıç değeri olan 5'te tuttuğunuz nokta imlecin altında kalır.

**Dilimleyicinizdeki gibi fare düğmeleri.** Bambu Studio veya OrcaSlicer'a alışıksanız, ayarlarda {{ui:workspace.controls}} altındaki {{ui:workspace.mouseScheme}} seçeneğini {{ui:workspace.mouseSchemeSlicer}} olarak ayarlayın. Bu durumda boş alanda sol tuşla sürüklemek görünümü döndürür, sağ tuş orta tuş gibi görünümü kaydırır ve Shift ile sol sürükleme seçim kutusunu çizer. Bir gövde üzerinde sürüklemek yine onu taşır ve kısa bir sağ tıklama yine menüyü açar. Bir çizimde sağ tuş da görünümü kaydırır.

**Fare düğmeleri CAD programındaki gibi.** layerling'in kendi düzeni Tinkercad ve Onshape'teki gibidir: sağ düğme görünümü döndürür, orta düğme kaydırır. {{ui:workspace.mouseSchemeFusion}} seçiliyken orta düğme görünümü kaydırır, Shift ile döndürür, Ctrl ve Shift ile yakınlaştırır. {{ui:workspace.mouseSchemeSolidWorks}} seçiliyken orta düğme görünümü döndürür, Ctrl ile kaydırır, Shift ile yakınlaştırır. Yaklaşmak için yukarı, uzaklaşmak için aşağı sürükleyin. Sağ düğme ikisinde de görünümü döndürür, tekerlek her zamanki gibi yakınlaştırır, sol düğme seçer ve taşır. Çizim düzdür, bu yüzden orada orta düğme onu her zaman kaydırır.

**3D fare.** Bir SpaceMouse veya başka bir 3D fare 3B görünümü döndürür, kaydırır ve yakınlaştırır: yakınlaştırmak için başlığı ileri itin, görünümü kaydırmak için yana kaydırın, eğmek için öne veya arkaya eğin ve çevirmek için burkun. Görünüm her zaman yatay kalır; bu yüzden başlığı sola veya sağa eğmek görünümü hareket ettirmez. Ayarlarda {{ui:workspace.controls}} altında {{ui:workspace.spaceMouseConnect}} düğmesine tıklayın ve tarayıcının açtığı pencerede cihazı seçin; seçim hatırlanır, bu nedenle yalnızca bir kez gereklidir. Bu özellik bu tür cihazlara erişebilen Chrome ve Edge'de çalışır; Firefox ve Safari'de çalışmaz. Bir yön ters gelirse, düğmenin altından ilgili seçeneği işaretleyin: yana kaydırma, yukarı ve aşağı kaydırma, yakınlaştırma, eğme veya burkma. Bazı 3D fareler tarayıcı tarafından oyun kumandası olarak da algılanır; bu durumda layerling, yeniden başlatma sonrasında {{ui:workspace.spaceMouseConnect}} düğmesine tıklamaya gerek kalmadan başlığı hareket ettirdiğiniz anda fareyi kendiliğinden devralır. Oyun kumandası olarak algılanan bir fare, işaretli yönlerini {{ui:workspace.spaceMouseConnect}} sonrasındakilerden ayrı tutar, çünkü bazı cihazlar orada ters yönde çalışır; kutuların altındaki bir satır farenin ne zaman bu şekilde okunduğunu belirtir. Görünümü ne kadar hızlı hareket ettireceği kutuların altındaki {{ui:workspace.spaceMouseSpeed}} kaydırıcısı ile ayarlanır; {{ui:workspace.zoomSpeed}} ve {{ui:workspace.panSpeed}} yalnızca normal fare içindir.

**3DxWare üzerinden 3D fare.** 3Dconnexion'ın sürücüsü 3DxWare ile 3D fare, Firefox ve Safari dahil her tarayıcıda çalışır. {{ui:workspace.controls}} altında {{ui:workspace.spaceMouse3dx}} seçeneğini işaretleyin; Firefox ve Safari'de bu baştan işaretlidir. Altındaki satır 3DxWare'in bulunup bulunmadığını söyler; çalıştığı hâlde bulunamıyorsa, bu satırın verdiği sayfayı bir kez açıp sertifikasını kabul edin. 3DxWare bağlıyken görünümü o hareket ettirir ve fare ayrıca diğer yollardan okunmaz. Ters çevrilmiş yönler ve {{ui:workspace.spaceMouseSpeed}}, 3DxWare'in kendi ayarlarının üzerine etki eder; ters çevrilmiş yönler bu yol için ayrı tutulur. Farenin tuşları layerling komutlarını çalıştırabilir: bunları 3DxWare'in ayarlarında, Layerling altında ayarlayın; orada araç çubuğunun komutları ve üstten görünüm gibi görünümler sunulur. 3DxWare'in kendi görünüm tuşları görünümü görünüm küpü gibi döndürür. Harekette bir sorun varsa aynı yerdeki {{ui:workspace.spaceMouseReport}} yardımcı olur: {{ui:workspace.spaceMouseReportRecord}} düğmesine basın, fareyi 10 saniye hareket ettirin, ardından {{ui:workspace.spaceMouseReportSave}} ile dosyayı hata bildirimine ekleyin; bir kez {{ui:workspace.spaceMouse3dx}} işaretliyken, bir kez de işaretsizken kaydedin. 3DxWare'in Layerling ayarlarında, parçalar üzerinde çalışmak için doğru gezinme modu Object Mode'dur: diğer modlar kamerayı sahnenin içinde uçurur ve fazlasıyla hızlı olabilir. 3DxWare görünümü çok hızlı hareket ettirirse bir bildirim bunu söyler. Eğme en üst noktanın ötesine de devam eder; {{ui:workspace.spaceMouseStopAtTop}} işaretliyse fareyle olduğu gibi tam üstten ve tam alttan görünümde durur.

![Ayarların Denetimler sayfası, 3D fareye kadar kaydırılmış: "Bir sorun için rapor" dosyada neler olacağını söyler, altında Kaydet düğmesi vardır.](shot:space-mouse-report)

Tablet veya telefonda iki parmakla yakınlaştırma (açıp kıstırarak) ve görünümü kaydırma (birlikte kaydırarak) yapılır. Boş alanda tek parmak görünümü döndürür ve oraya dokunmak seçimi temizler; bir şekil veya tutamaç üzerinde ise tıpkı sol fare düğmesi gibi tasarım üzerinde çalışır. Bir şeklin üzerinden başlayan tek parmakla da görünümü döndürmek için görünüm çubuğunda {{ui:camera.touchRotate}} anahtarını açın. Bu anahtar dokunmatik ekrana sahip cihazlarda görünür.

Kalemli bir grafik tablet fare gibi davranır: kalem ucu sol düğme, kalemin yan düğmesi ise görünümü döndürmek ve menüyü açmak için sağ düğmedir. Tabletin kısayol tuşları sürücüsünden layerling'in [klavye kısayollarına](chapter:shortcuts) atanabilir.

**Tablette mümkünse bir kalemle çalışın.** Ucu parmak ucundan çok daha incedir ve hedeflediğiniz yeri kapatmaz; böylece çizimdeki küçük noktalar, ince çizgiler ve tutamaçlar, ölçüm noktaları ve kenarlar tam olarak yakalanır ve uzun süreli çalışma daha az yorucu olur. layerling parmağın noktalara, çizgilere, tutamaçlara ve kenarlara fare imlecinden biraz daha uzaktan ulaşmasına zaten izin verir, ancak yine de en hassas yol kalemdir. Bu durum tabletin kalem olarak tanıdığı bir kalem (S Pen, Apple Pencil ve benzerleri) için geçerlidir. Kauçuk uçlu sıradan bir kalem ekran tarafından parmak olarak algılanır ve parmaktan daha ince değildir. Böyle bir kalem, bir seçimin etrafındaki tutamaçları parmak mesafesinden değil, fare gibi yalnızca bulundukları yerden yakalar. Parmakla veya kalemle bir kaydırıcı yalnızca düğmesinden tutup yana sürüklediğinizde hareket eder: çubuğun başka bir yerinden başlayan bir kaydırma hareketi paneli kaydırır ve değeri olduğu gibi bırakır.

Tablette sağ fare düğmesi yoktur: parmağınızı bir şekil veya boş alan üzerinde yarım saniye sabit tutun; boş alanda **Tümünü seç** seçeneğiyle birlikte sağ tıklamanın açtığı menü açılır. Aynı menüdeki **Çoklu seç** tablette Shift tuşunun yerini alır: ardından bir gövdeye her dokunuşunuz, boş alana dokunana veya [[Esc]] tuşuna basana kadar onu seçime ekler veya seçimden çıkarır; boş alandaki tek parmak yine görünümü döndürür. Seçili bir şeklin etrafındaki tutamaçlar parmakla biraz yanlarından da yakalanabilir.

### Görünüm küpü

Sol üstteki küp nereye baktığınızı gösterir. Yüzlerinden birine tıklamak üstten, alttan, önden, arkadan, soldan veya sağdan düz görünüme geçer. Küpün bir köşesine tıklamak modele o köşeden çapraz olarak bakar, bir kenarın yakınına tıklamak ise iki yüz arasında o kenardan bakar; imleç üzerindeyken ilgili nokta aydınlanır. [[1]] ile [[6]] arasındaki sayı tuşları da düz görünümleri verir. Bunlarla birlikte [[Shift]] tuşunu basılı tutarsanız görünüm [[Shift]]+[[F]] gibi seçime de yakınlaşır.

Tıpkı sağ fare düğmesiyle sürükler gibi görünümü döndürmek için küpü sürükleyin. Hiçbir şey seçili değilken ok tuşları da görünümü döndürür: her basışta 15°, [[Shift]] ile 90°, [[Alt]] ile 1°. Modeli gösterdikleri yöne döndürürler - [[→]] ön yüzünü sağa çevirir, [[↑]] ön yüzünü yukarı eğer. [[Ctrl]] basılı tutulduğunda ise oklar görünümü ekran boyunca kaydırır: her basışta resmin onda biri, ayrıca [[Shift]] ile birlikte yarısı kadar. Model gösterdikleri yöne hareket eder. Bir şey seçiliyse oklar onu taşır; görünümü döndürmek için önce boş alana tıklayın. Dokunmatik ekranda bu işlem {{ui:camera.touchRotate}} açılmadan tek parmakla çalışır.

Aşağıdakiler, ayarlarda {{ui:workspace.appearance}} altında {{ui:workspace.viewCubeLocksSideView}} açıkken geçerlidir; başlangıçta kapalıdır. Küpün bir yüzüne tıklamak ya da [[1]] ile [[6]] arasındaki tuşlardan biri, parçaları hizalamak için görünümü o yüze de kilitler: yüz perspektifsiz, düz gösterilir ve görünüm artık dönmez; kaydırma ve yakınlaştırma çalışmaya devam eder. Küpün köşesindeki bir kilit bunu gösterir. [[Esc]], kilide tıklamak ya da aynı yüzü bir kez daha seçmek önceki görünüme döner. {{ui:camera.home}}, küpün bir köşesi ya da kenarı, küpü sürüklemek ve ok tuşları da kilidi kaldırır, ancak geri dönmez.

### Görünüm çubuğu

Sol kenarda dar bir çubuk vardır. En üstten itibaren her düğmeye bir bakış; tablonun üzerindeki düğme, bilgisayarın yanında bulundurmak için tabloyu tek bir sayfaya yazdırır veya PDF olarak kaydeder:

{{print-table}}

| | Düğme | Ne işe yarar | Tuş |
|---|---|---|---|
| {{icon:house}} | {{ui:camera.home}} | Tüm sahneyi görünür kılar | [[Home]] |
| {{icon:crosshair}} | {{ui:camera.focusSelection}} | Seçime yakınlaşır; hiçbir şey seçili değilse tüm sahneye | [[F]] |
| {{icon:plus}} | {{ui:camera.zoomIn}} | Bir adım yakınlaştırır | [[+]] |
| {{icon:minus}} | {{ui:camera.zoomOut}} | Bir adım uzaklaştırır | [[−]] |
| {{icon:rotate-3d}} | {{ui:camera.touchRotate}} | Tek parmak bir şeklin üzerinde de görünümü döndürür (yalnızca dokunmatik ekranlar) |  |
| {{icon:pointer}} | {{ui:camera.touchHandles.all}} | Parmağın hangi tutamaçlara ulaşabileceği: tümü, taşıma, boyut, döndürme veya hiçbiri (yalnızca dokunmatik ekranlar) |  |
| {{icon:cuboid}} | {{ui:camera.orthographic}} | Perspektifsiz düz görünüm veya geri dönüş | [[O]] |
| {{icon:picture-in-picture-2}} | {{ui:camera.secondView}} | Kendi penceresinde ikinci bir görünüm |  |
| {{icon:ViewScrollbarsIcon}} | {{ui:camera.showScrollbars}} | Görünümü kaydıran kaydırma çubukları |  |
| {{icon:GridEyeIcon}} | {{ui:camera.hideWorkplane}} | Alttan bakmak için plakayı ve ızgarasını gizler |  |
| {{icon:sliders-vertical}} | {{ui:detail.title}} | Modelin etrafında ne kadar detay çizileceği: notlar, ölçüler, ızgara ve daha fazlası | [[V]] basılı tutulduğunda tümünü gösterir |
| {{icon:panels-top-left}} | {{ui:camera.placeWorkplane}} | Çalışma düzlemini bir yüzeye yerleştirir | [[W]] |
| {{icon:square-dashed-mouse-pointer}} | {{ui:camera.sketchFromFace}} | Tıkladığınız bir yüzeyin dış hatlarından çizim oluşturur |  |
| {{icon:scan}} | {{ui:camera.sketchFromOutline}} | Seçimin dış hatlarından çizim oluşturur |  |
| {{icon:scan-eye}} | {{ui:camera.lookOntoWorkplane}} | Görünümü çalışma düzlemine dik çevirir | [[P]] |
| {{icon:eye}} | {{ui:camera.hideFaceWorkplane}} | Bir yüzeydeki çalışma düzlemini gizler (yalnızca taban plakasındaki olağan yerinde değilken) |  |
| {{icon:arrow-down-to-line}} | {{ui:camera.resetWorkplane}} | Çalışma düzlemini taban plakasına geri koyar (yalnızca oradaki olağan yerinde değilken) | [[Alt]]+[[W]] |
| {{icon:slice}} | {{ui:camera.sectionView}} | İçini görmek için görünümü kesit olarak açar |  |
| {{icon:ruler-dimension-line}} | {{ui:camera.tapeTools}} | Noktalar ve kenarlar arasını ölçer |  |
| {{icon:FramingSquareIcon}} | {{ui:camera.cornerRulerTool}} | Bir köşeye ölçekli bir gönye yerleştirir |  |
| {{icon:ProtractorIcon}} | {{ui:camera.protractor}} | Noktalar veya yüzeyler arasındaki açıyı ya da bir çizginin eksenlere göre açısını ölçer |  |
| {{icon:ToolbarNoteIcon}} | {{ui:editor.tool.note}} | Tasarım üzerine bir not yerleştirir | [[N]] |
| {{icon:eye}} | {{ui:visibility.notes}} | Notları ve referans noktalarını gösterir veya gizler | [[Shift]]+[[N]] |

Bazı düğmeler yalnızca kullanılabildikleri yerde görünür: dokunmatik ekranda parmaklar için olan ikisi, bilgisayarda ikinci görünüm ve çalışma düzlemi taban plakasındaki olağan yerinde değilken onun gözü ile oku. {{ui:workspace.measureBar}} açıkken şerit metre, gönye ve açıölçer bunun yerine kendi çubuklarında yer alır (kesit görünümü yalnızca görünüm çubuğu gizlendiğinde oraya taşınır).

Daha ayrıntılı olarak:

- {{ui:camera.home}} tüm sahneyi yeniden görüş alanına getirir. Kısayolu [[Home]] tuşudur; hiçbir şey seçili değilken [[F]] de aynı işi yapar.
- {{ui:camera.focusSelection}} seçime yakınlaşır ([[F]] veya [[Shift]]+[[F]]); hiçbir şey seçili değilken [[F]] gibi tüm sahneyi görüş alanına getirir.
- {{ui:camera.zoomIn}} ve {{ui:camera.zoomOut}} tıpkı [[+]] ve [[−]] tuşları gibi adım adım yakınlaştırır ve uzaklaştırır.
- {{ui:camera.orthographic}} paralel kenarların paralel kaldığı düz bir görünüme geçer. Ölçüm yapmak ve kenarları hizalamak için bu genellikle perspektif görünümden daha rahattır. [[O]] iki görünüm arasında geçiş yapar ve ikinci bir tıklama geri döndürür.
- {{ui:camera.secondView}} aşağıda açıklandığı gibi tasarımın ikinci bir görünümünü kendi penceresinde açar. İkinci bir tıklama pencereyi kapatır.
- {{ui:camera.showScrollbars}} görünümün alt kenarına ve sağ kenarına birer kaydırma çubuğu koyar. Her çubuk yalnızca plaka veya bir parça kendi yönünde görünümün dışına taştığında görünür. Görünümü akıcı biçimde kaydırmak için bir çubuğu sürükleyin, biraz hareket ettirmek için ucundaki oka tıklayın (devam etmek için basılı tutun) veya görünümün büyük bir kısmı kadar kaydırmak için çubuğun yanına tıklayın. Hiçbir şey dönmez ve ok tuşlarının aksine çubuklar bir parça seçiliyken de çalışır - küçük ayrıntılara yakından bakarken kullanışlıdır. İkinci bir tıklama çubukları gizler; ayarlardaki {{ui:workspace.startWithScrollbars}} bir tasarımın onlarla açılıp açılmayacağını belirler. Bu tarayıcı da anahtarın durumunu hatırlar.
- {{ui:camera.hideWorkplane}} (ızgara üzerindeki göz) bir tasarımın alt tarafına alttan bakabilmeniz için plakayı ve ızgarasını gizler. Yalnızca görünüm değişir: yeni şekiller yine çalışma düzlemine yerleşir. İkinci bir tıklama plakayı yeniden gösterir. Bir yüzeyde çalışma düzlemi varken adı {{ui:camera.hideBuildPlate}} olur ve yalnızca yapı plakasını gizler: yüzeydeki çalışma düzlemi kalır, onun kendi gözü {{ui:camera.hideFaceWorkplane}} vardır. Aynı zamanda komut aramasında bir komuttur, bu yüzden kendi tuşunuzla açıp kapatabilirsiniz.
- {{ui:camera.placeWorkplane}}, şerit metre ve gönye kendi başlarına birer araçtır; aşağıda ve [Ölçüm ve notlar](chapter:measuring-and-notes) bölümünde ele alınmıştır.

Çubuğun en üstündeki küçük ok, yolunuzun üstünde kalıyorsa çubuğu gizler. Aynı düğme sürüklendiğinde çubuğu düzenleyicide herhangi bir yere taşır, çizimde de öyle; çift tıklamak onu yerine geri koyar. Döndürülmüş bir çizimin 3B önizlemesi de başlığından tutularak aynı şekilde taşınır.

Ayarlardaki {{ui:workspace.viewBarButtons}}, hiç kullanmadığınız düğmeleri çubuktan çıkarır: her düğme için bir onay işareti vardır, {{ui:workspace.ribbonShowAll}} ise hepsini geri getirir. Tuşlar ve komut araması çıkardığınız şeyi yine de çalıştırır.

Görünüm, çubuğun tek sütuna sığması için yeterince yüksek değilse, hiçbir düğmenin alt kenarın altında kalmaması için çubuk iki sütun halinde durur. Daha büyük kontroller ({{ui:workspace.toolbarSize}}) daha fazla yükseklik gerektirir; {{ui:workspace.measureBar}} açıkken çubuk üç düğme daha kısa olur ve daha alçak bir görünümde tek sütunda kalır.

Bir tasarım bıraktığınız şekilde açılır: görünümün açısı, yakınlaştırması ve konumu bu tarayıcıda onunla birlikte saklanır; böylece Ana Sayfa'ya gittikten veya sayfayı kapattıktan sonra da kaldığınız yerden devam edersiniz. Kaydedilen bir dosya (.lyl) görünümü de beraberinde taşır, bu yüzden başka bir yerde de aynı görünümde açılır. Görünüm geri alma geçmişinin bir parçası değildir.

Her tasarımda kendi dört görünümünüzü de saklayabilirsiniz. [[Shift]]+[[7]], [[Shift]]+[[8]], [[Shift]]+[[9]] veya [[Shift]]+[[0]] görünümü tam olarak o anki haliyle - açı, konum, yakınlaştırma ve düz veya perspektif - o tuşun altına kaydeder ve tuşun tek başına kullanılması ([[7]], [[8]], [[9]] veya [[0]]) onu geri getirir. Sol üstteki bir mesaj kaydı onaylar; aynı tuşun altına tekrar kaydetmek görünümü değiştirir. Yukarıdaki görünüm gibi, kaydedilen görünümler de bu tarayıcıda tasarımla birlikte kalır, kaydedilen bir dosyada (.lyl) taşınır ve geri alma geçmişinin bir parçası değildir.

### Ayrıntı düzeyi

Görünüm çubuğundaki {{ui:detail.title}}, modelinizin etrafında ne kadar detay çizileceğini {{ui:detail.level5}} ile {{ui:detail.level1}} arasında ayarlayan bir kaydırıcı açar. {{ui:detail.level4}} notları ve plaka etiketlerini, {{ui:detail.level3}} ayrıca referans noktalarını, taşırken görünen mesafeleri, orijine olan mesafeleri ve plakanın üzerindeki yüksekliği, {{ui:detail.level2}} ayrıca seçimdeki ölçüleri, yakalama kılavuz çizgilerini ve eksen oklarını, {{ui:detail.level1}} ise bunlara ek olarak ızgarayı da gizler. {{ui:detail.distances}} taşırken görünen mesafeleri, orijine olan mesafeleri ve plakanın üzerindeki yüksekliği; {{ui:detail.dimensions}} ise seçimin ölçü kutularını (genişlik, derinlik, yükseklik) ve açıları kapsar.

![Ayrıntı düzeyi penceresi: üstte kaydırıcı, altında modelin çevresine çizilen her öğe için ayrı bir anahtar.](shot:detail-level)

Kaydırıcının altında bunların her birinin kendi anahtarı vardır; birini değiştirdiğinizde düzey {{ui:detail.own}} adını alır. Seçimdeki kareler ve oklar olan {{ui:detail.handles}}, burada kapatmadığınız sürece her düzeyde kalır. Ayarlarda kapattığınız şeyler her düzeyde kapalı kalır. [[V]] tuşunu basılı tutmak, [[Q]] ve [[Shift+Q]] ile gizlenenler de dahil her şeyi bir anlığına gösterir. Bu sırada tıkladığınız bir alan, tuşu bıraktıktan sonra da açık kalır. Yalnızca görünüm değişir: yakalama ve ölçüm çalışmaya devam eder, şerit metrenin bir ölçümü her zaman kalır ve ne tasarım ne de bir dışa aktarma değişir. Çizimin notlar, diğer parçaların kenarları, ölçüler ve ızgara için kendi kaydırıcısı vardır ve bu tarayıcı her ikisini de hatırlar.

### Kendi penceresinde ikinci bir görünüm

{{ui:camera.secondView}} aynı tasarımı kendi kamerası üzerinden gösteren bir pencere açar; böylece aynı anda iki yandan görebilirsiniz - örneğin yukarıdan çalışırken önden. Düzenleyicide yaptığınız her değişiklik anında orada görünür; tasarım yalnızca ana pencerede değiştirilir ve tutamaçlar da orada kalır. İkinci pencerede fare ve görünüm küpü görünümü tıpkı buradaki gibi döndürür; tuşlar da aynı şekilde çalışır: [[1]] ile [[6]] arası, [[F]], [[Home]], [[O]], [[+]] ve [[−]], döndürmek için ok tuşları ([[Alt]]: 1°) ve kaydırmak için oklarla birlikte [[Ctrl]]. Oradaki [[F]] tuşu düzenleyicide seçili olana yakınlaşır. Tasarımın dört kayıtlı görünümü orada da çalışır: [[7]], [[8]], [[9]] ve [[0]] onları geri getirir ve bu tuşlardan biriyle [[Shift]] o pencerenin görünümünü o tuşun altına kaydeder - her iki pencere için. Kendi görünüm çubuğunda {{ui:camera.home}}, {{ui:camera.focusSelection}}, {{ui:camera.zoomIn}}, {{ui:camera.zoomOut}}, {{ui:camera.orthographic}} ve {{ui:camera.hideWorkplane}} bulunur ve bunlar yalnızca o pencerede etkilidir. Pencere bıraktığınız yerde, aynı boyutta açılır ve düzenleyiciyle birlikte kapanır. Telefon ve tabletlerde bu düğme gösterilmez.

## İçine bakma: kesit görünümü

Çalışma düzlemi düğmelerinin altındaki kesme aracı olan {{ui:camera.sectionView}}, duvarları, oyukları ve birbirine geçen parçaları kontrol edebilmeniz için görünümü bir düzlem boyunca keserek açar. Gerçekte hiçbir şey kesilmez: tasarım, dosyaları ve her dışa aktarım bütün kalır. Düzlemin bir katının içinden geçtiği yerde kesit yüzeyi gövdenin renginden biraz daha koyu bir renkle doldurulur, içindeki bir delik ise boş kalır; böylece dolu ile içi boşu ayırt edebilirsiniz. Dolu yüzey, düzlem hareketini durdurduktan kısa bir an sonra görünür. {{ui:camera.sectionCutFace}} altında kesitin nasıl görüneceğini seçersiniz: başlangıç seçeneği olan {{ui:camera.sectionCutFaceHatch}}, kesiti teknik çizimdeki gibi tarar ve başka bir gövdenin içinde kalan gövde ters yönde taranır; böylece ikisi birbirinden ayrılır. {{ui:camera.sectionCutFaceFill}} düz dolgu yapar; {{ui:camera.sectionCutFaceOpen}} ise açık bırakır ve gövdenin kabuğunun içine bakarsınız. Bu seçim her tasarım için geçerlidir.

![X ekseni boyunca kesilip açılmış bir gövdenin yanında Kesit görünümü aracının penceresi: kesit içteki deliği gösterir.](shot:section-view)

- Düzlemin keseceği ekseni seçin: konum alanlarında olduğu gibi X (genişlik), Y (derinlik) veya Z (yükseklik). Düzlem tasarımınızın ortasından başlar.
- {{ui:camera.sectionOrientation}} bu eksenlerin neyi izleyeceğini belirler. {{ui:camera.sectionOrientationWorld}} tasarımın eksenlerini alır. {{ui:camera.sectionOrientationWorkplane}} çalışma düzlemininkileri alır: bu durumda Z ona paralel keser, X ve Y ona dik olur ve konum onun orijininden itibaren sayılır. Çalışma düzlemi eğik bir yüzeyin üzerindeyken o yüzeye paralel kesersiniz ve çalışma düzlemini taşıdığınızda kesit de onunla birlikte hareket eder. {{ui:camera.sectionOrientationView}} düzlemi ekrana bakacak şekilde çevirir: önde kalanları kaldırır ve kaydırıcı onu bakış doğrultunuz boyunca tasarımın daha derinine iter; örneğin gömülü bir parçaya ulaşıp ona tıklamak için. Görünümü döndürdüğünüzde kesit de onunla birlikte döner; yakınlaştırmak ve görünümü kaydırmak onu yerinde bırakır. Kesiti sabit tutup kesit yüzüne yandan bakmak için {{ui:camera.sectionFollowView}} seçeneğini kapatın.
- {{ui:camera.sectionFollowView}} altındaki {{ui:camera.sectionMoveWithCamera}}, başlangıçta kapalıdır ve kesiti Blender'daki gibi hareket ettirir: kamera önündeki uzaklığını korur, yani yakınlaştırmak daha derine keser ve konum bu uzaklıktır. Bir kesit açıkken `[` / `]` tuşları onu 1 mm geriye veya daha derine taşır ([[Shift]] / `{` `}`: 10 mm); [[Alt]] ile fare tekerleği de aynısını yapar, panel açık ya da kapalı olsun; boya fırçası kullanılırken tuşlar fırçaya aittir.
- {{ui:camera.sectionCoarse}} düzlemi tüm tasarım boyunca hareket ettirir; {{ui:camera.sectionFine}} milimetrenin onda birlik adımları için düzlemi bulunduğu yerin iki yanına biraz kaydırır. Konumu elle de yazabilirsiniz.
- Konumun yanındaki {{ui:camera.sectionTop}} ve {{ui:camera.sectionBottom}}, düzlemi seçtiğiniz öğelerin (veya hiçbir şey seçili değilse tüm tasarımın) en üstünün ya da en altının hemen içine yerleştirir; örneğin tam bir kenarda ölçüm yapmak için. X ve Y üzerinde ve görünüm eksenleriyle birlikte {{ui:camera.sectionMax}} ve {{ui:camera.sectionMin}} olarak görünürler.
- Eksenlerin yanındaki düğme kesitin diğer tarafını gösterir, {{ui:camera.sectionReset}} düzlemi yeniden ortaya alır ve {{ui:camera.sectionShowPlane}} mavi düzlemi gizler.
- Kesitin açığa çıkardığı yerlere, iç duvarlar dahil, tıklayıp onları seçebilirsiniz.
- {{ui:camera.sectionWorkplane}} çalışma düzlemini kesitin üzerine yerleştirir. Kesit düzleminin üzerinde durur ve bir kesimin bıraktığı yüzey gibi, kalan gövdeden dışa doğru bakar. Ardından eskize geçerseniz eskiz tam olarak orada başlar ve soluk dış hat kesiti gösterir; bunun boyunca çizim yapabilir ve ona yakalayabilirsiniz. Örneğin kesitle açtığınız oyuğa tam oturan bir kapağı bu şekilde eskizle çizersiniz. Eksenlerin yanındaki düğme hangi tarafın kalacağını ve bununla birlikte çalışma düzleminin hangi yöne bakacağını seçer. Çalışma düzlemini her zamanki gibi taban tablasına geri koyabilirsiniz.
- {{ui:camera.sectionSketch}} doğrudan kesitin üzerinde, kesitin dış hatları çizgi olarak eklenmiş şekilde yeni bir eskiz başlatır: bir delik gerçek bir daire, yuvarlatılmış bir köşe ise bir yay olarak gelir. Bunları değiştirin, ihtiyacınız olmayanları silin, yenilerini çizin ve bitirin: gövde kesitten kesilip çıkarılan tarafa doğru büyür; böylece kapak, ek parça veya conta gibi başka bir parçaya oturması gereken bir parça o parçanın kendi dış hattından başlar. Eksenlerin yanındaki düğme o tarafı seçer. SVG'de olduğu gibi yalnızca görünür gövdeler sayılır ve delikler zaten çıkarılmış olur.
- {{ui:camera.placeWorkplane}} düğmesinin yanındaki {{ui:camera.sketchFromFace}} aynı şeyi kesit görünümü olmadan tek tıklamayla yapar: ona tıklayın, ardından bir parçanın düz bir yüzeyine tıklayın. O yüzey üzerinde dış hattı ve içindeki tüm deliklerle — delikler gerçek daireler olarak — yeni bir eskiz başlar; yalnızca tıkladığınız parça sayılır. Bitirdiğinizde gövde yüzeyden dışa doğru büyür; böylece başka bir parçanın cıvata delikleriyle hizalanması gereken bir plaka veya kapak doğrudan o deliklerden başlar. [[Esc]] veya düğmeye ikinci kez tıklamak işlemi iptal eder. Yüzey, kenarlar boyunca bir bütün oluşturan alandır: aynı düzlemde yer alan diğer kısımlar — örneğin ona yalnızca bir köşeden değen ikinci bir yüz ya da düzlemin parçanın daha içinde yapacağı bir kesim — dışarıda kalır.
- Yanındaki {{ui:camera.sketchFromOutline}}, tek bir yüzey yerine bütün nesneleri alır: bir veya daha fazla nesne seçip ona tıklayın. Çalışma düzlemine dik bakıldığında görülen dış hatları, boydan boya geçen deliklerle birlikte çalışma düzlemi üzerinde yeni bir eskize dönüşür. Çalışma düzlemi taban tablasındayken bu, üstten dış hattır; o yandan görünüm için önce çalışma düzlemini bir yan yüzeye yerleştirin. Gizli nesneler dışarıda kalır ve seçili bir delik dışa aktarımda olduğu gibi diğerlerini keser.
- {{ui:camera.sectionMeasure}} doğrudan kesit üzerinde ölçüm yapar: dış hat mavi renkte görünür ve üzerine iki tıklama hem mesafeyi hem de düzlemin iki ekseni boyunca bileşenlerini verir. Her iki nokta da önce köşeler olmak üzere dış hatta yakalanır. İkinci tıklama karşı duvarın herhangi bir yerine denk geldiğinde ilk noktaya dik olarak yakalanır; böylece tam nişan almadan et kalınlığını, aralıkları ve boşluğu okursunuz. Üçüncü bir tıklama bir sonraki ölçümü başlatır, [[Esc]] ölçmeyi sonlandırır. Bu işlem noktaları da temizler, böylece bir sonraki seferde geri gelmezler; sayının yanındaki çöp kutulu düğme ise ölçmeyi bitirmeden noktaları temizler. Düzlemi hareket ettirmek ölçümü temizler. Bir silindirden veya delikten geçen kesit gibi yuvarlak bir dış hatta küçük bir artı işareti merkezi işaretler ve merkez de yakalanır. Daire üzerinde bir noktaya tıklayın, ardından karşısındaki noktaya yaklaşın: ikinci tıklama tam merkezin karşısına oturur ve sayı Ø değerini, yani çapı gösterir. Merkezden daire üzerindeki bir noktaya gittiğinizde R değerini, yani yarıçapı alırsınız. Daire üzerinde bir ilk noktadan sonra kesikli bir halka karşıdaki noktayı işaretler ve işaretçiyi biraz daha uzaktan yakalar.
- {{ui:camera.sectionExportSvg}}, kesme düzlemindeki dış hatları lazer, çizici, şablon veya conta için 1:1 ölçekte SVG olarak kaydeder. X kesiti sağdan, Y kesiti önden, Z kesiti üstten görülür. Dışa aktarımda olduğu gibi yalnızca görünür gövdeler dahil edilir, delikler zaten çıkarılmıştır ve aynı renkteki gövdeler tek bir dış hatta birleştirilir. Her renk dolgusuz kendi yolu olarak kalır; böylece lazer yazılımı bunları ayrı katmanlar olarak korur.

Araç penceresi düğmesine tutunur. Bir şeyi kapatıyorsa başlık çubuğundan tutup çalışma düzleminin herhangi bir yerine sürükleyin; bir sonraki seferde de orada açılır. Yerine geri koymak için başlık çubuğuna çift tıklayın veya düğmesinin üzerine bırakın.

X ve [[Esc]] araç penceresini kapatır; bir ölçüm sürüyorsa [[Esc]] önce ölçümü sonlandırır. Kesit; {{ui:camera.sectionActive}} ile kapatana, pencere açıkken çubuktaki düğmesine tıklayana veya tasarım genel bakışına dönene kadar açık kalır. Etkin olduğu sürece düğmesi vurgulu kalır. Kesilip çıkarılan tarafa yerleştirdiğiniz her şey yalnızca kesiti kapattığınızda görünür. Tablette [[Esc]] yoktur, bu nedenle araç penceresinde iki düğme daha bulunur: {{ui:camera.sectionBack}} bir ölçüm sürüyorsa onu sonlandırır, yoksa araç penceresini kapatır; {{ui:camera.sectionConfirm}} ise araç penceresini tek adımda kapatır. Bilgisayarda bunlar görünmez.

## Çalışma düzlemi

Yeni şekiller çalışma düzlemiyle hizalanır. Başlangıçta bu, ızgaralı taban tablasıdır. Ancak bir yan yüzeye veya eğik bir yüzeye bir şey yerleştirmek için onu herhangi bir yüzeyin üzerine koyabilirsiniz.

1. [[W]] tuşuna basın veya {{ui:camera.placeWorkplane}} öğesine tıklayın.
2. Fareyi bir gövdenin yüzeyi üzerinde gezdirin. Yüzey aydınlanır.
3. Bir tıklama çalışma düzlemini oraya yerleştirir. Artık eklediğiniz her şey o yüzeyin üzerinde durur.

![Bir kamanın eğimindeki çalışma düzlemi: ızgarası eğimi izler, yeni silindir de ona dik durur.](shot:workplane-on-slope)

Bunun yerine boş taban tablasına tıklarsanız çalışma düzlemi yeniden normal düzlem olur: ızgarasıyla tüm tabla, orijin ortada. Tıklarken [[Alt]] tuşunu basılı tutarsanız çalışma düzlemi tıkladığınız noktada, yakalama ızgarası üzerinde düz bir şekilde durur. Yeni şekiller ve bitirilmiş bir eskiz (döndürülmüş olanlar dahil) artık tablanın ortası yerine orada görünür. Çalışma düzlemi bu şekilde taban tablasının üzerinde düz dururken tabla yalnızca dış hattını gösterir: aynı düzlemdeki iki ızgara titreyen bir desen oluştururdu.

Bir yüzeyin üzerinde çalışma düzleminin orijini normalde ızgaraya yakalanır. Yüzeyin bir köşesine yakın tıklarsanız tam olarak o köşeye oturur. Bir kenara yakın tıklarsanız kenarın üzerinde durur ve ızgara onunla hizalanır; ızgaranın açısını bilerek bu şekilde seçersiniz. Yakınında bir köşe veya kenar yoksa, yatay bir yüzeydeki ızgara gövdeye paralel uzanır; dolayısıyla döndürülmüş bir kutuda ızgara da onunla birlikte dönmüş olur.

Yerleştirirken tablanın yanına tıklamak veya [[Esc]] tuşuna basmak çalışma düzlemini taban tablasına geri döndürür. Daha da hızlısı {{ui:camera.resetWorkplane}} düğmesidir: çalışma düzlemi olağan yerinde değilken aşağı oklu düğme görünüm çubuğunda göz simgesinin altında yer alır. [[Shift]]+[[W]] çalışma düzlemini doğrudan seçili gövdenin üst yüzeyine koyar. [[Alt]]+[[W]], bir şey seçili olsun veya olmasın, onu istediğiniz zaman taban tablasına geri koyar. Tıklarken [[Shift]] tuşunu basılı tutarsanız düzlem ters yöne bakar.

Çalışma düzlemi bir yüzeyin üzerindeyken {{ui:camera.placeWorkplane}} yanında bir göz simgesi görünür. Tasarıma net bir bakış için çalışma düzlemini bırakmadan gizler: yeni şekiller yine o yüzeye konur ve döndürme yine onun etrafında döner. Göze bir tıklama onu yeniden gösterir; yeni bir çalışma düzlemi ayarlamak da aynı şeyi yapar. Bir kutunun boyut tutamaçları da yan yüzeylerinden birinde duran çalışma düzlemini izler: köşe ve kenar tutamaçları o yüzeyde yer alır ve her biri kutunun kendisi boyunca uzanan genişliğini, uzunluğunu veya yüksekliğini değiştirir. Yüzeyin ortasındaki tutamaç ise yüzeye dik boyutu değiştirir. Birden fazla seçili gövde de bir duvardaki, alt yüzeydeki, eğimli yüzeydeki veya bir yüzey üzerinde döndürülmüş çalışma düzlemini izler: tutamacı çektiğiniz yönde düzlemin eksenleri boyunca büyür ve üzerinde durdukları yüzeyde kalırlar; girilen boyutlarda da aynı şekilde çalışır.

Doğrudan çalışma düzlemine bakmak için [[P]] tuşuna basın veya görünüm çubuğundaki {{ui:camera.placeWorkplane}} yanındaki {{ui:camera.lookOntoWorkplane}} öğesine tıklayın. Görünüm, yeni şekillerin büyüdüğü taraftan, orijini ortada olacak şekilde çalışma düzlemini tam dik görene kadar döner. Taban tablasında bu, üstten görünümdür.

## Baskı tablaları

Bir tasarım tek bir tablanın basabileceğinden fazlasını içerdiğinde — örneğin kapağı ve ek parçalarıyla bir kutu — birden fazla baskı tablasına sahip olabilir. {{ui:editor.group.arrange}} grubundaki {{ui:editor.tool.buildPlates}} öğesine tıklayın veya bir gövdeye sağ tıklayıp açılan menüden {{ui:plates.moveTo}} seçeneğini seçin. Görünümün alt kısmında her tabla için bir düğme içeren bir çubuk belirir; üzerindeki sayı tablada kaç gövde durduğunu gösterir.

![Yan yana iki baskı tablası, her birinin üzerinde bir gövde.](shot:build-plates)

- Her tabla çalışma düzlemi kadar büyüktür ve tablalar ilkinin sağında, aralarında 20 mm boşlukla yan yana durur. Bir gövde, taban izinin ortasının üzerinde durduğu tablaya aittir; bu yüzden onu sürükleyip geçirerek diğer tablaya koyarsınız. Bir tasarım en fazla 12 tabla tutabilir.
- Çubuktaki bir tablaya tıklamak ona odaklanır; yeni şekiller, içe aktarılan dosyalar ve yapıştırılan parçalar artık onun üzerine konur. {{ui:plates.showAll}} hepsini birden gösterir. Bir tablaya çift tıklamak veya {{ui:plates.rename}} öğesini seçmek, tablaya üzerine yazılan "Kapak" gibi bir ad verir. 3B görünümde başka bir tablaya çift tıklamak veya {{ui:contextMenu.centreView}} seçmek de onu etkin tabla yapar.
- {{ui:plates.remove}} düğmesinden sonraki {{ui:plates.selectBodies}} düğmesi, etkin tabladaki tüm görünür gövdeleri seçer. Bütün bir tabla başka bir tasarıma böyle aktarılır: tablayı seçin, kopyalamak için [[Ctrl]]+[[C]] veya kesip almak için [[Ctrl]]+[[X]] tuşlarına basın, diğer tasarımı açın, gitmesi gereken tablaya tıklayın ve [[Ctrl]]+[[V]] tuşlarına basın. Parçalar o tablaya önceki yerleşimleriyle konur. [[Delete]] ise bunun yerine tablayı boşaltır.
- Tabla üzerinde yeni bir eskiz de etkin tablada başlar: eskiz alanı o tablayı üzerindeki gövdelerle birlikte gösterir ve biten gövde orada durur.
- {{ui:plates.moveLeft}} ve {{ui:plates.moveRight}} sırayı değiştirir; gövdeler tablalarıyla birlikte taşınır. {{ui:plates.remove}} etkin tablayı kaldırır; üzerindeki gövdeler aynı konumuyla ilk tablaya gider. Sıradaki tabla, kaldırılan tabla sonuncuysa ondan önceki tabla etkin olur ve görünüm ona döner.
- {{ui:plates.hide}}, birden fazla tabla varken etkin tabladaki tüm gövdeleri tabla yüzeyiyle birlikte tek bir geri alma adımında ([[Ctrl]]+[[Z]]) gizler veya gösterir. [[Shift]] ve tıklama diğer tüm tablaları gizler ya da geri getirir; gizli gövdeler dışa aktarılmaz.
- {{ui:plates.arrange}} seçili gövdeleri veya tümünü en büyükten başlayarak 5 mm aralıklarla tablalara satır satır yerleştirir ve gerektikçe yeni tabla ekler. Bir tabladan büyük olan gövde olduğu yerde kalır.
  Seçim, üzerinde durduğu tabladan veya birden çok tablaya yayılmışsa etkin tabladan başlar ve sonraki tablalarda devam eder, hiçbir zaman öncekilere dönmez; orada yer bulamayan olduğu yerde kalır.
- Yanındaki {{ui:plates.perRow}} listesi bir satırda kaç tablanın duracağını belirler: sekiz tabla dörderli iki satır halinde durabilir. Sonraki satır önde yer alır ve gövdeler tablalarıyla birlikte taşınır; Geri Al, satırları ve gövdeleri birlikte eski hâline getirir.
- {{ui:plates.export}}, seçili ne olursa olsun etkin tablayı tek tıklamayla tablanın adıyla bir 3MF olarak yazar. Başka bir biçim için [[Shift]] ile tıklamak dışa aktarma penceresini o tabla seçili halde açar.
- Bir yazıcı seçiliyse her gövde kendi tablasına göre kontrol edilir ve baskı yüksekliği o tabladaki en alçak gövdeden itibaren sayılır. Sığmayan bir gövde içeren tablanın numarası kırmızı görünür.
- Özelliklerde X ve Y, gövdenin kendi tablasının ortasından itibaren sayılır.

Dışa aktarma penceresi bu durumda {{ui:export.plates}} seçeneğini sunar: tasarımdaki gibi yan yana tek dosyada tüm tablalar; tabla başına bir dosya (STL, 3MF ve OBJ), indirilirken bir ZIP içinde paketlenir ve {{ui:export.saveToShared}} ile klasöre ayrı dosyalar olarak yazılır; veya ilk tablanın konumuna yerleştirilmiş tek bir tabla. Dilimleyici her dosyayı tek bir tabla olarak açar; bu yüzden tablaları birbiri ardına basmak için tabla başına dosya seçeneğini kullanın. OrcaSlicer'da tüm tablaları içeren bir 3MF dosyasında “Hizala”, aynı tablaya birlikte sığmayan gövdeleri her tablaya bir tane gelecek şekilde yerleştirir. Gövdeleri tablalar arasında taşımak, yerleştirmek, tablaları sıralamak ve bir tablayı kaldırmak geri alınabilir; boş bir tabla ekleme ve bir tablayı adlandırma geri alma adımı olmadan tasarımla birlikte saklanır.

## Izgara ve yakalama

Izgara, tablanın boyutunu gösterir. Sağ altta **yakalama adımı** bulunur: taşıma ve ölçeklendirme örneğin 1 mm gibi bu boyuttaki adımlarla yakalanır. İnce işler için daha küçük, kaba düzenleme için daha büyük yapın. Şeritteki {{ui:editor.tool.snapToGrid}} seçili şekilleri sonradan en yakın ızgara kesişimine taşır. Taşırken şekiller diğer şekillere de yakalanır; bkz. [Seçme ve düzenleme](chapter:select-and-arrange). Fare olmadan: [[Alt]]+[[1]] ile [[Alt]]+[[0]] arası menünün ilgili girişini seçer ([[Alt]]+[[1]] yakalamayı kapatır), [[,]] ve [[.]] ise adımı bir kademe küçültür veya büyütür. Bu, eskizde de çalışır.
Fareyi hareket ettirmeden orta fare düğmesiyle kısa bir tıklama, yakalama adımı menüsünü doğrudan işaretçinin yanında açar; eskizde de çalışır. Orta düğmeyi basılı tutup sürüklemek yine görünümü kaydırır. 3D düzenleyicide menünün başlık satırında mm / in anahtarı da vardır; böylece menüyü kapatmadan milimetre ile inç arasında geçiş yaparsınız.

> **İpucu:** Parçaları tam olarak birbirine oturturken görünümü döndürmeyi bırakın. Üstten veya önden dik görünüme geçmek için sayı tuşlarını kullanın ve düz görünüm için [[O]] tuşuna basın. Böylece iki kenarın gerçekten aynı hizada olup olmadığını hemen görürsünüz.

### Ayarlar penceresi

Başlık satırındaki dişli çark ({{ui:editor.workspaceSettings}}) ayarları açar. Solda dokuz alan vardır: {{ui:workspace.appearance}}, {{ui:workspace.controls}}, {{ui:workspace.output}}, {{ui:workspace.ribbon}}, {{ui:workspace.measurement}}, {{ui:workspace.workplane}}, {{ui:workspace.shapeDefaults}}, {{ui:workspace.history}} ve {{ui:backups.settingsTitle}}. Her değişiklik hemen geçerli olur. Alttaki {{ui:workspace.makeDefault}} geçerli ayarları varsayılan olarak kaydeder; böylece yeni bir tasarım bunlarla başlar. Açtığınız bir dosya kendi ayarlarını getirir; yanındaki {{ui:workspace.useMyDefault}} ise açık tasarıma birimleri ve ölçeği koruyarak kayıtlı renklerinizi, ızgaranızı, hassasiyeti, yakalama ızgarasını ve geri kalan ayarları uygular (birimler aynıysa hassasiyet ve yakalama ızgarası da gelir). Varsayılanınızda bir yazıcı varsa o yazıcı kendi tabla boyutuyla birlikte gelir; yoksa tasarım kendi tablasını ve yazıcısını korur. Sağ üstteki {{ui:workspace.close}} pencereyi kapatır. Bu bölüm ayarları tek tek ele alır. Başlangıç sayfasında üstteki {{ui:dashboard.settings}} aynı pencereyi tasarım olmadan açar: orada her değişiklik doğrudan yeni tasarımlar için varsayılanınıza gider ve ayarları bir tasarımla varsayılan arasında taşıyan düğmeler yoktur. Bu tarayıcıya ait alanlar, örneğin {{ui:backups.settingsTitle}}, orada da vardır; yalnızca açık bir tasarım gerektirenler eksiktir: önceki sürümlerin listesi, şerit düğmelerinin ve favorilerin listeleri, {{ui:workspace.startViewUseCurrent}}, {{ui:workspace.fitTestMake}} ve 3D farenin kaydı.

Üstündeki {{ui:profiles.title}}, örneğin her yazıcı için bir tane olmak üzere birkaç ayar kümesini saklar. {{ui:profiles.save}} pencerenin ayarlarını bir ad altında kaydeder, bu tarayıcıda on iki adede kadar; {{ui:profiles.apply}} ise bunları {{ui:workspace.useMyDefault}} gibi açık tasarıma uygular, yazıcı ve tablasıyla yakalama adımı da dahil olmak üzere. Ayar dosyası da bunları yanında taşır.

Yanındaki {{ui:workspace.exportSettings}} penceredeki ayarları bir dosyaya (layerling-settings-<date>.json) kaydeder: renkler, ızgara, gölgeler, kamera ve şekil varsayılanları; tema, araç çubuğu boyutu, görünüm küpü köşesi, şekil renkleri ve her yazıcının payıyla birlikte. Başka bir bilgisayarda veya tarayıcı verilerini kaybettikten sonra {{ui:workspace.importSettings}} dosyayı yeniden okur: yeni tasarımlar için varsayılanınız olur ve {{ui:workspace.useMyDefault}} gibi açık tasarıma uygulanır. Klavye kısayollarındaki kendi tuşlarınız da birlikte gelir.

Alanların üstündeki {{ui:workspace.search}}, alanını bilmeden bir ayarı bulur. **yakınlaştırma** yazın; bununla ilgili ayarlar tüm alanlardan sağda alt alta sıralanır ve oradan hemen değiştirilebilir. Etiketler, ipuçları ve menü seçenekleri aranır; başka yaygın sözcükler de ilgili ayarı bulur (fare tekerleği, koyu mod). Bir alanın yanındaki sayı oradan kaç ayar bulunduğunu gösterir; alana tıklamak bulunan ayarlar işaretli olarak o alanın tamamını açar. [[Esc]] veya çarpı işareti aramayı temizler.

### Görünüm: tema ve görünüm küpü

{{ui:workspace.theme}} tüm programın renk şemasını belirler: {{ui:workspace.themeSystem}} bilgisayarınızı izler, diğerleri {{ui:workspace.themeLight}}, {{ui:workspace.themeSilver}}, {{ui:workspace.themeDark}} ve {{ui:workspace.themeGraphite}} seçenekleridir. Bunu düzenleyicinin sağ üstünden de değiştirebilirsiniz.

![Gümüş renk düzeninde düzenleyici: nötr gri yüzeyler ve açık bir çalışma alanı.](shot:editor-silver)

{{ui:workspace.shapeColors}}, yeni bir şeklin başlangıç rengini şekil kitaplığındaki resimlere koyar (türünün rengini veya {{ui:inspector.saveDefaults}} ile kaydettiğiniz rengi). Gri resimleri tercih ediyorsanız kapatın; tarayıcınız bu seçimi hatırlar.

{{ui:workspace.viewCubePosition}} görünüm küpünü çalışma düzleminin başka bir köşesine yerleştirir: {{ui:workspace.viewCubePositionTopLeft}} (her zaman olduğu gibi), {{ui:workspace.viewCubePositionTopRight}}, {{ui:workspace.viewCubePositionBottomLeft}} veya {{ui:workspace.viewCubePositionBottomRight}}. Sol üst dışındaki herhangi bir köşede görünüm çubuğu küpün boşalttığı yere yukarı kayar. Sağ altta küp {{ui:inspector.snapGrid}} denetiminin hemen üzerinde durur. Sağda bir şeklin özellikleri açıkken sağdaki küp onların soluna kayar. Köşe seçimi bu tarayıcıda saklanır ve her tasarım için geçerlidir. Telefon gibi dar bir pencerede bu ayar gizlenir ve küp sol üstte kalır.

{{ui:workspace.viewCentredOnOpenArea}} (baştan açık) 3D görünümü sağdaki özellikler panelinin açık bıraktığı kısma ortalar. Tüm genişliğe ortalandığında model ortanın solunda durur ve çizgileri panelin arkasındaki bir noktaya koşar; bu yüzden görünüm yatırılmamış olsa da ufuk eğik görünebilir. Hiçbir şey seçili değilken de panelin yeri ayrılır, bu yüzden seçim yaptığınızda görünüm yerinden oynamaz; yalnızca panel küçültüldüğünde, ayrıldığında veya yeniden yerleştirildiğinde kayar. Seçim bu tarayıcıdaki tüm tasarımlar için geçerlidir.

### Şerit: boyut ve düğmeler

{{ui:workspace.toolbarSize}} üstteki şeridin düğmelerini, şekil menüsünü, soldaki görünüm çubuğunu ve sağdaki özellikler panelini küçültür veya büyütür: {{ui:workspace.toolbarSizeSmall}}, {{ui:workspace.toolbarSizeMedium}} (her zamanki boyutu) veya {{ui:workspace.toolbarSizeLarge}}. Küçük boyut dizüstü bilgisayarlarda çalışma düzlemi için daha fazla alan bırakır; büyük boyuta ise geniş ekranlarda veya dokunarak basmak daha kolaydır. Büyük düğmelerde pencere yeterince geniş değilse daha fazla şerit grubu tek bir düğmeye daralır; gruplar yalnızca bu da yetmediğinde veya {{ui:editor.ribbonPin}} açıkken ikinci bir satıra geçer. Boyut ayarı, ayarların {{ui:workspace.ribbon}} sekmesinde yer alır, bu tarayıcıda saklanır ve her tasarım için geçerlidir.

{{ui:workspace.ribbonButtons}} hiç kullanmadığınız grupları ve düğmeleri şeritten çıkarır. Listesini açmak için bir gruba tıklayın: {{ui:workspace.ribbonGroupShown}} tüm grubu kaldırır, bir düğmenin yanındaki onay işareti ise yalnızca o düğmeyi çıkarır. {{ui:workspace.ribbonShowAll}} her şeyi geri getirir. İçinde hiç düğme kalmayan bir grup gizlenir ve diğerleri yana kayar; böylece şeridin daha büyük bir bölümü tek satıra sığar.

![Çalışma alanı ayarlarının Şerit sayfası: şeritten çıkarılabilen grupların ve düğmelerin listesi.](shot:settings-ribbon)

Çıkardığınız öğeler yalnızca şeritten kaldırılır: komut araması ([[Ctrl]]+[[K]]) onları yine bulur ve kısayol tuşları çalışmaya devam eder. Bir grubun yanındaki oklar grubu listede yukarı veya aşağı, dolayısıyla şerit boyunca taşır; {{ui:workspace.ribbonResetOrder}} varsayılan sırayı geri getirir. Bir düğmenin yanındaki oklar da aynı şekilde düğmeyi kendi grubu içinde taşır. Yardım her zaman yerinde kalır. Şekiller grubu diğer gruplar gibi taşınabilir ve çıkarılabilir; paneli yine de komut aramasından açılabilir. Bu tercih bu tarayıcıda saklanır ve {{ui:workspace.exportSettings}} dosyasına da kaydedilir. Ayar 3B düzenleyici için geçerlidir; çizim görünümünün kendine ait bir çubuğu vardır. Orada {{ui:editor.group.clipboard}} ve {{ui:editor.group.history}}, 3B şeritte {{ui:editor.group.shapes}} grubunun önünde oldukları sürece en önde yer alırlar; {{ui:editor.group.shapes}} grubunun arkasına taşınırlarsa {{ui:sketch.group.select}} grubunun arkasında kalırlar.

Düğme çıkardığınız bir grup, alt kenarında küçük bir ok gösterir. Fareyi üzerinde tutun veya oka dokunun; bu düğmeler altında açılır ve hemen kullanılabilir. Katlanmış bir grupta ok, açılan kutunun kenarındadır. Listenin üstündeki {{ui:workspace.ribbonMore}} oku kapatır. Tümüyle çıkarılan bir grupta ok yoktur, basit modda da yoktur.

Bir grubun listesinde {{ui:workspace.ribbonGroupShown}} seçeneğinin altında bulunan {{ui:workspace.ribbonFold}}, pencere tüm gruplara sığmadığında bu grubun nasıl davranacağını belirler. {{ui:workspace.ribbonFoldAuto}} varsayılan davranıştır: en az kullanılan gruplar önce daraltılır. {{ui:workspace.ribbonFoldAlways}} geniş bir pencerede bile grubu tek bir düğme halinde katlı tutar; böylece az yer kaplar ama yine de elinizin altında olur. {{ui:workspace.ribbonFoldKeep}} grubun ancak diğer tüm gruplardan sonra daraltılmasını sağlar. {{ui:workspace.ribbonResetOrder}} bu seçimi de sıfırlar. {{ui:editor.section.mirrorPattern}}, {{ui:editor.section.splitShape}}, {{ui:editor.section.edgesWalls}} ve {{ui:editor.section.surface}} ayrı birer gruptur: her biri tek başına taşınabilir, daraltılabilir ve şeritten çıkarılabilir. Listenin üstündeki {{ui:workspace.ribbonFoldAll}} tüm grupları bir kerede katlar; şerit kısa kalır ve her grup farenin altında açılır. {{ui:workspace.ribbonUnfoldAll}} bunu geri alır.

Aynısı şeridin üzerinde de yapılır: bir grubun adına sağ tıklayın (tablette parmağınızı üzerinde tutun). Menüden grubun nasıl katlanacağını seçer, onu sola veya sağa taşır, şeritten çıkarır ya da {{ui:ribbonMenu.settings}} seçeneğini açarsınız. Çıkarılan grup ayarlardan geri gelir. Basit modda bu menü yoktur.

{{ui:favorites.title}}, herhangi bir gruptan en sık kullandığınız araçları tek bir yerde toplar. Şeritteki bir düğmeye veya kütüphanedeki bir şekle sağ tıklayıp {{ui:favorites.add}} seçeneğini seçin; tablette ise bunun yerine kısa bir süre basılı tutun. Yukarıdaki listede bir düğmenin yanındaki yıldız da aynı işi yapar. Favoriler, {{ui:editor.group.file}} grubunun yanında ayrı bir grup olarak durur. Grup adını görünümün içine doğru sürüklediğinizde ölçüm çubuğu gibi görünümün üzerinde yüzen bir çubuk haline gelir: ilk düğmesi çubuğu daraltır, bu düğmeden sürükleyerek çubuğu taşıyabilirsiniz ve şeridin üzerine bırakırsanız eski yerine geri döner. Sağ alt köşesindeki tutamaç, tek sütundan tek satıra kadar yan yana kaç düğme dizileceğini ayarlar. Sırayı değiştirmek için bir favoriyi diğerinin üzerine sürükleyin (tablette kısa süre basılı tutup ardından taşıyın) veya üzerine sağ tıklayın. Bir düğmeyi kendi grubundan çıkarsanız bile favorisi yerinde kalır. Tüm bu ayarlar bu tarayıcıda saklanır ve {{ui:workspace.exportSettings}} dosyasına da dahil edilir. Ayarlarda {{ui:favorites.title}} altındaki {{ui:workspace.ribbonGroupShown}} işaretini kaldırırsanız favoriler şeritten çıkar ve yüzen çubuk olarak da gizlenir; kütüphane favorilerini korur ve işaretledikleriniz ayarlardaki listede kalır.

### Görünüm: hızlı mod

{{ui:workspace.fastMode}} daha yavaş bilgisayarlar içindir. Gölgeleri, tüm gövdelerdeki kenar çizgilerini ve kamera ataletini kapatır; görünümü yalnızca ekran çözünürlüğünde çizer. Kendi ayarlarınız daha sonrası için saklanır ve bu mod etkinken geçersiz kılınan anahtarların yanında {{ui:workspace.offInFastMode}} yazar. Yavaş bir bilgisayarda nelerin yardımcı olacağına dair daha fazla bilgiyi aşağıdaki "layerling yavaş çalıştığında" bölümünde bulabilirsiniz.

### Görünüm: çalışma alanı ve çizim renkleri

Çalışma alanının renkleri {{ui:workspace.appearance}} altında ayarlanır: {{ui:workspace.workplane}} altındaki ızgara renginin yanında, açık tema için {{ui:workspace.backgroundColor}} ve {{ui:workspace.surfaceColor}} yer alır (koyu temalar kendi renklerini korur). Her renk seçeneği, seçili rengi gösteren bir düğmedir. Tıklandığında renk alanı, hazır renkler satırı, hex kodu alanı ve rengi layerling başlangıç değerine döndüren bir ok içeren küçük bir pencere açılır. Yazılan hex değeri [[Enter]] tuşuna basılarak veya pencerenin dışına tıklanarak onaylanır.

Çizim görünümünün kendi renkleri vardır: sayfanın çevresindeki pencere için {{ui:workspace.sketchBackground}}, ızgaranın altındaki sayfa için {{ui:workspace.sketchPlateColor}} ve {{ui:workspace.sketchGridColor}} (tümü açık tema içindir). {{ui:workspace.sketchGridMajorColor}}, çizimin daha koyu ızgara çizgilerine ayrı bir renk verir; seçilmezse bu çizgiler ızgara renginden türetilir. {{ui:workspace.sketchMatch}}, koyu çizgiler dahil çalışma alanının renklerini tek tıkla devralır. Ayarlar penceresi bir çizim yaparken de açılabilir ve yeni renkleri anında görebilirsiniz.

{{ui:workspace.classicLook}}, çalışma alanını Tinkercad'deki görünümüne göre ayarlar: beyaz zemin, her santimetrede bir koyu çizgi bulunan açık mavi milimetre ızgarası, siyah kenar çizgileri, yukarıdan gelen ışık ve yumuşak gölgeler. Sonrasında her değer tek başına değiştirilebilir. Tüm ayarlar başlangıçta layerling'in klasik görünümüyle gelir; hangisinin sizin için en uygun olduğu monitörünüze bağlıdır.

![Görünüm altındaki ayarlar: açık tema için arka plan ve çalışma düzlemi renkleri ile tüm gövdelerde kenar çizgileri anahtarı.](shot:settings-appearance)

![Koyu renk şemasındaki düzenleyici. Renk şemasını sağ üstten seçebilirsiniz: Sistem, Açık, Gümüş, Koyu veya Grafit.](shot:editor-dark)

### Görünüm: eksen okları ve kenar çizgileri

{{ui:workspace.showAxes}} (varsayılan olarak açıktır) tablanın sol ön köşesinde üç ok çizer: sağa doğru kırmızı **X**, arkaya doğru yeşil **Y** ve yukarı doğru mavi **Z**; konum alanları da bu yönlere göre sayar. Bu, Tinkercad'in, CAD programlarının ve dilimleyicilerin de kullandığı sağ el kuralıdır. Çalışma düzlemi bir yüzeye yerleştirildiğinde oklar da onu takip eder. Görüşünüzü engelliyorsa buradan kapatabilirsiniz. Oklar açıkken ızgaranın merkez artısı da aynı renkleri alır: X ekseni boyunca uzanan çizgi kırmızı, Y ekseni boyunca uzanan çizgi yeşil olur; böylece küçük bir parçada bile her eksenin hangi yöne gittiğini hemen görürsünüz. Çizimde de iki sıfır çizgisi bu renkleri alır.

{{ui:workspace.edgeLines}}, her gövdenin etrafına {{ui:workspace.edgeColor}} renginde (Tinkercad'de olduğu gibi başlangıçta siyah) bir dış çizgi çizer: koyu renkler birbirine karıştığında şekilleri ayırt etmeye yardımcı olur. Varsayılan olarak kapalıdır ve içe aktarılan çok büyük ağlar bu işlemin dışında bırakılır.

![Kenar çizgileri açık olan üç koyu gövde: dış çizgiler gövdeleri birbirinden ayırır.](shot:edge-lines)

{{ui:workspace.strongHoles}} delikleri daha koyu gri renkte, daha az saydam ve etrafı koyu bir çizgiyle çevrili olarak çizer. Saydam gövdeler arasında bir deliği bulmak zorlaştığında yardımcı olur. Kenar çizgilerinin aksine hızlı modda da açık kalır.

Altındaki {{ui:workspace.holeOpacity}}, deliklerin yüzde 10 ile 90 arasında ne kadar opak çizileceğini belirler. Daha düşük değerler, bir deliğin gövdeyle nerede birleştiğini daha iyi görmenizi sağlar. Başlangıçta otomatik olarak yüzde 52 veya {{ui:workspace.strongHoles}} etkinken yüzde 72'dir; kaydırıcıya çift tıklayarak bu değere geri dönebilirsiniz.

{{ui:workspace.holeColor}}, henüz gruplanmamış deliklerin grisinin yerini alır. {{ui:workspace.holeColorBody}} her deliği katı gövdeyken sahip olduğu renkte çizer, {{ui:workspace.holeColorCustom}} ise hepsini {{ui:workspace.holeColorOwn}} altında seçtiğiniz renkte çizer. Renkli deliklerin çevresinde her zaman koyu bir çizgi bulunur, böylece onları saydam gövde sanmazsınız; {{ui:workspace.strongHoles}} bu durumda onları yalnızca daha yoğun yapar. Yalnızca görünüm değişir, gövdeler ve dışa aktardıklarınız değişmez.

{{ui:workspace.surfaceOpacityBelow}}, çalışma düzlemini yalnızca ona alttan bakarken inceltir: yüzde 100 (üstten olduğu gibi) ile yalnızca ızgaranın kaldığı yüzde 0 arasında. Kaydırıcıya çift tıklamak 100'e döndürür.

{{ui:workspace.flushFaces}} aynı düzlemdeki yüzeylerin nasıl çizileceğini belirler. {{ui:workspace.flushFacesHatch}} (varsayılan) görünümü sakin tutar ve seçili gövdelerin diğer tüm görünür gövdelerle çakışan düz yüzeylerini çapraz taramayla işaretler; eğri yüzeyler ve 20.000'den fazla üçgene sahip çok ince ağlar atlanır. {{ui:workspace.flushFacesCalm}}, deliklerin, seçili ve seçili olmayan gövdelerin aynı düzlemdeki yüzeylerini titreme ve işaret olmadan sakin tutmak için aynı küçük derinlik kaydırmalarını kullanır. {{ui:workspace.flushFacesFlicker}} derinlik kaydırmasını kapatarak yüzeylerin titremesini sağlar (görünüm ekran kartına ve tarayıcıya göre değişir). Bu tarayıcıdaki tüm tasarımlar için geçerlidir. İki cismin yüzeylerinin aynı hizada olduğu yerde, o noktaya tıklamak küçük cismi seçer; yalnızca bir delik, delik yoksa da zaten seçili olan cisim ondan önce gelir. Orada çizilen de aynı cisimdir ({{ui:workspace.flushFacesFlicker}} hariç).

### Görünüm: ışık ve gölgeler

{{ui:workspace.showShadows}} düşen gölgeleri açar ve kapatır. İki kaydırıcı gövdelerin nasıl aydınlatılacağını belirler. {{ui:workspace.shadowStrength}} düşen gölgelerin ne kadar koyu olacağını ayarlar; {{ui:workspace.shadeContrast}} ise ışığı eşit dağılımlı ortam ışığından ana ışığa doğru kaydırır: "keskin" tarafa doğru gölgeli yüzler koyulaşır ve gölgeler daha belirginleşir, "yumuşak" tarafa doğru ise her şey daha düz görünür. En üst uçta kontrast çok güçlenir; böylece gölgeli yüzler ve gölgeler iyice koyulaşır. {{ui:workspace.shadowSoftness}} gölge kenarlarını keskin yerine yumuşak yapar. {{ui:workspace.lightAzimuth}} ana ışığı tablanın etrafında döndürür (0° önden, 90° sağdan), {{ui:workspace.lightElevation}} ise yükseltir; 90°'de ışık Tinkercad'de olduğu gibi tam tablanın tepesinde durur ve gölgeler doğrudan gövdelerin altına düşer. {{ui:workspace.softLighting}} ışığın büyük bölümünü baktığınız yönden getirir ve görünümle birlikte döner: hiçbir yüzey karanlıkta kalmaz ve yukarı bakan koyu renkli bir yüzey beyaza patlamaz. Gölgeler için ana ışık hafifçe kalır ve kontrast kaydırıcısı çalışmaya devam eder. Işık düşük açıdayken hâlâ parlak bir yansıma görünüyorsa {{ui:workspace.lightElevation}} değerini 90°'ye çıkarın; bu durumda Tinkercad gibi görünür. {{ui:workspace.lightReset}} her şeyi sıfırlar.

### Görünüm: çalışma düzlemindeki ölçüler

{{ui:workspace.showMoveDimensions}} sürüklerken veya ok tuşlarıyla hareket ettirirken ne kadar kaydırdığınızı, {{ui:workspace.showOriginDimensions}} ise seçimin tablanın orijinine olan uzaklığını (birden fazla gövde seçiliyken de) gösterir. {{ui:workspace.dimensionsAlwaysVisible}} ile bu ölçüler — ve tabla üzerinde durmayan bir gövdenin tabladan yüksekliği — yalnızca sürüklerken değil, kalıcı olarak görünür kalır. Döndürülmüş bir gövde seçiliyken açıları altında, çalışma düzlemi üzerinde gösterilir; {{ui:workspace.showRotationAngles}} bunu kapatır. Ayrıntılar için [Ölçüm ve notlar](chapter:measuring-and-notes) bölümüne bakın.

### Kontroller: seçme ve taşıma

{{ui:workspace.selectBeforeMoving}}: etkinleştirildiğinde bir gövdenin önce seçilmesi gerekir, yalnızca bir sonraki sürükleme hareketi onu taşır. Bu özellik, çocukların veya aceleci ellerin gövdelere dokunması durumunda ve dokunmatik ekranlarda çok işe yarar.

{{ui:workspace.frameByDirection}}: sağa doğru sürüklenen bir seçim çerçevesi yalnızca tamamen içinde kalanları, sola doğru sürüklenen çerçeve ise (kesikli çizgiyle gösterilir) SketchUp'ta olduğu gibi temas ettiği her şeyi seçer.

{{ui:workspace.doubleClickOpensSketch}} ekstrüze edilmiş bir çizime çift tıklandığında Tinkercad'de olduğu gibi çizimin yeniden açılıp açılmayacağını, {{ui:workspace.doubleClickOpensGroup}} ise bir gruba veya pakete çift tıklandığında düzenleme için açılıp açılmayacağını belirler. {{ui:workspace.doubleClickCentersView}} boş çalışma düzlemine çift tıklandığında görünümün o noktaya taşınıp taşınmayacağına karar verir.

{{ui:workspace.objectSnap}}, bir şekli sürüklerken kenarlarının ve merkezinin diğer şekillere yakalanmasını sağlar; sağ alttaki ızgara menüsünde de aynı anahtar bulunur. {{ui:workspace.cruise}}, Tinkercad'deki Cruise gibi yeni bir şeklin fare imlecine takılıp altındaki yüzeye konmasını sağlar; kapatıldığında yeni şekil tablanın ortasında belirir. Ayrıntılar için [Seçme ve düzenleme](chapter:select-and-arrange) bölümüne bakın.
{{ui:workspace.snapHighlight}} (ızgara menüsünde: {{ui:inspector.snapHighlight}}) bir şekli sürüklerken veya yeniden boyutlandırırken yapıştığı her çizgiye ince, saydam bir panel diker; bütün bir yüzün hizalandığı yerde daha belirgindir. Siz açana kadar kapalıdır.

{{ui:workspace.pasteCentered}}: Yapıştırma işlemi parçaları geldikleri yer yerine birlikte çalışma düzleminin ortasına yerleştirir ve üzerine indirir. Tabladan uzağa düşebilen, başka programlardan kopyalanmış parçalar için kullanışlıdır.

{{ui:workspace.moveAlongShapeAxes}}: Döndürülmüş veya eğik bir şekil seçiliyken ok tuşları, sürükleme ve kırmızı, yeşil ve yukarı/aşağı tutamaklar onu ızgara yerine kendi eksenleri boyunca taşır, pembe kılavuzlar da onu aynı şekilde döndürülmüş şekillerle hizalar. Bunun yerine ızgara boyunca taşımak için [[J]]'yi basılı tutun.

{{ui:workspace.showShapeWorkplaneWhileMoving}}: Döndürülmüş veya eğik bir şekil kendi eksenleri boyunca taşınırken ([[J]] basılıyken veya {{ui:workspace.moveAlongShapeAxes}} açıkken), şekille hizalı bir çalışma düzlemi gösterilir. Bu yalnızca bir kılavuzdur: çalışma düzlemi ve yeni şekillerin gideceği yer olduğu gibi kalır.

### Kontroller: fare ve kamera

{{ui:workspace.zoomSpeed}} yavaştan hızlıya bir kaydırıcıdır: fare tekerleğinin ve dokunmatik yüzeyin yakınlaştırma hızını ayarlar; yakınlaştırma düğmeleri ve tuşları kendi küçük adımlarını korur. {{ui:workspace.panSpeed}} de yavaştan hızlıya bir kaydırıcıdır: görünümü kaydırdığınızda kameranın fareyi ne kadar hızlı takip edeceğini belirler; orta konumda tuttuğunuz nokta imlecin altında kalır. {{ui:workspace.cameraInertia}}: fareyi bıraktıktan sonra görünüm kısa bir süre daha dönmeye veya kaymaya devam edip yumuşakça yavaşlar. Kapatıldığında Tinkercad ve Fusion 360'ta olduğu gibi hemen durur.

### Kaydetme ve dışa aktarma

{{ui:workspace.stlAsDownload}}: Chrome ve Edge her seferinde bir STL veya 3MF'yi aynı dosyanın üzerine yazar. Bunun yerine normal bir indirme almak için bunu açın: tarayıcı dosyaları ad (1).stl, ad (2).stl şeklinde numaralandırır.

{{ui:workspace.lylAsDownload}}: Bazı bilgisayarlarda Chrome ve Edge'in kaydetme iletişim kutusu dosya döndürmez. Bunu atlamak için bu seçeneği açın: Dışa aktar > LYL, [[Ctrl]]+[[S]] ve Farklı kaydet her zaman tasarımı İndirilenler klasörüne koyar.

{{ui:workspace.confirmTabClose}}: Bir tasarım açıkken sekmeyi kapatmak veya yenilemek tarayıcınızın kendi "Siteden ayrıl?" sorusunu gösterir. Tasarımlarınız her değişiklikten sonra zaten kaydedildiği için bu soru yalnızca bir hatırlatmadır. İfade tarayıcıya aittir.

### Görünüm: görünüm ayarları

{{ui:workspace.startInPerspective}}: düzenleyici düz (ortografik) görünüm yerine perspektif görünümde açılır.

{{ui:workspace.startWithScrollbars}}: tasarım, görünümün kaydırma çubukları açık olarak açılır. Tasarımla birlikte ve {{ui:workspace.makeDefault}} ile kaydedilir.

{{ui:workspace.showViewBar}}: kapatıldığında görünüm çubuğu 3B düzenleyicide gizlenir; çizim görünümü kendi çubuğunu korur. {{ui:workspace.measureBar}} açık olmadığı sürece ölçüm araçları da onunla birlikte gizlenir; açıksa şerit metre, gönye, açıölçer ve kesit görünümü ayrı bir çubukta yer alır. Bu çubuk okundan sürüklenerek taşınır ve üzerine tıklanarak daraltılır. Her iki ayar da tasarımda değil, bu tarayıcıda saklanır.

{{ui:workspace.viewBarOpensOnHover}}: daraltılmış bir görünüm çubuğu, fare okun üzerindeyken açılır ve araçlarından biri kullanımda değilse fare ayrıldıktan kısa bir süre sonra yeniden daralır. Çubuk bu şekilde açıkken oka tıklamak onu açık tutar. Yalnızca fare ile çalışır; dokunmatik ekranda çubuk eskisi gibi dokunarak açılır.

{{ui:workspace.showStepNotices}}: birleştirme gibi bir adımdan sonra görünümün sol üst köşesinde ne yapıldığını belirten ve {{ui:shortcuts.undo}} seçeneği sunan kısa bir mesaj gösterilir. Kapatıldığında bu mesajlar görünmez; sizden bir işlem bekleyen veya sorun bildiren mesajlar görünmeye devam eder ve şeritteki {{ui:editor.tool.undo}} düğmesinin üzerine geldiğinizde adımın adı yine gösterilir.

{{ui:workspace.showHoverHints}}: fare bir düğmenin, tutamacın veya okun üzerinde beklediğinde beliren küçük ipucu etiketleridir. Kapatıldığında hiçbir yerde görünmezler; soru işaretleri ve komut araması ([[Ctrl]]+[[K]]) araçları açıklamaya devam eder. Kapalıyken alttaki {{ui:workspace.hoverHintsOffOnWorkplaneOnly}} şeritteki, görünüm çubuğundaki ve pencerelerdeki ipuçlarını korur ve onları yalnızca 3D görünümün ve eskizin üzerinde kaldırır.

{{ui:workspace.showToolCards}}: Fareyi bir aracın üzerinde bir saniye bekletin; bir kart aracın ne yaptığını anlatır, birçok araçta resimle birlikte. Kütüphanedeki şekillerin ve birçok ayarın da kartı vardır. {{ui:interactiveHelp.title}} ([[Shift]]+[[F1]]) aynı metni ve resmi bir tıklamayla gösterir, tablette de.

{{ui:workspace.viewCubeKeepsTurn}}: görünüm küpünde Üst veya Alt yüzeye tıklandığında ya da 5 ve 6 tuşlarına basıldığında doğrudan aşağı veya yukarı bakar ve görünümü en yakın çeyrek dönüşe yuvarlayarak mevcut yönünü korur. Tablaya sağdan bakıyorsanız, sağ taraf altta kalır. Başlangıçta olduğu gibi kapalıyken ön taraf her zaman altta yer alır.

{{ui:workspace.viewCubeLocksSideView}}: varsayılan olarak kapalıdır. Açıkken görünüm küpünün bir yüzüne tıklamak veya [[1]]–[[6]] tuşları, [[Esc]], kilit simgesi ya da aynı yüze tekrar tıklayarak serbest bırakana kadar görünümü o yüzde düz tutar. Kapalıyken görünüm o yüze döner ve hemen serbestçe döndürülebilir. Bu tarayıcıdaki tüm tasarımlar için geçerlidir.

{{ui:workspace.startView}}, yeni bir tasarımın açılacağı ve {{ui:camera.home}} ile geri dönülecek açıyı belirler. Görünümü istediğiniz gibi döndürüp yakınlaştırın, ardından {{ui:workspace.startViewUseCurrent}} düğmesine tıklayın; {{ui:workspace.startViewStandard}} ön sağdan bakan standart görünümü geri getirir. Bu ayar bu tarayıcıdaki her tasarım için geçerlidir. Daha önce açtığınız bir tasarım ise yine bıraktığınız şekilde açılır.

{{ui:workspace.overhangAngle}}, görünürlük menüsünden Sarkmaları göster seçeneğini açtığınızda bir yüzeyin sarkma sayılacağı açıdır: bu yüzeyler kırmızı ve beyaz çizgilerle taranır. 30° temkinli bir değerdir, 70° baskıda iyi soğutmaya güvenir; 45° ise yaygın başlangıç değeridir. Sarkmalar gösterilirken görünümün altındaki bir satır en dik sarkmayı ve kaç cm² alanın destek gerektirdiğini yazar.

{{ui:workspace.booleanTriangleLimit}}, içe aktarılan bir ağda kesme, birleştirme veya kesiştirme yaparken ağın en fazla kaç üçgene sahip olabileceğini sınırlar; çünkü bu hesaplama tarayıcınızda yapılır. Sınırın üzerindeki bir ağ işlenmez; önce ağı sadeleştirin veya bilgisayarınız kaldırabiliyorsa sınırı yükseltin. Daha yüksek bir sınır, düzenleyiciyi birkaç saniyeliğine dondurabilir.

### Ölçüm: birimler, ölçek ve yakalama adımları

{{ui:workspace.measurement}} altında {{ui:workspace.units}}, ölçülerin gösterileceği birim ({{ui:workspace.scale}}: metrik sistemde milimetre, santimetre veya metre; emperyal sistemde inç veya fit), bir sayının kaç ondalık basamak göstereceği ({{ui:workspace.accuracy}}), taşıma ve boyutlandırmanın yakalanacağı {{ui:workspace.snapGrid}} ve {{ui:workspace.customSnapGrids}} altında kendi yakalama adımlarınız ayarlanır.

Ayarlardaki {{ui:workspace.measurement}} altında {{ui:workspace.units}} belirlenir. {{ui:units.imperial}} seçildiğinde layerling şeklin üzerinde, özellikler panelinde, şerit metrede ve cetvelde her ölçüyü inç cinsinden gösterir. Yakalama ızgarası 1/64 ile 1 inç arasında adımlar sunar ve tabladaki ızgara inç cinsinden (1/8 ile 1 inç arası, varsayılan 1/4 inç) çizilerek her tam inçte (1 inçlik ızgarada her fitte) daha belirgin bir çizgi gösterilir. {{ui:workspace.inchFormat}} altında inç değerlerinin Tinkercad'deki gibi kesirli (1 5/8, 1/64 inçe yuvarlanmış) mi yoksa {{ui:workspace.accuracy}} altında belirlenen ondalık basamak sayısıyla ondalıklı (1.625) mı görüneceğini seçebilirsiniz. "1 5/8" dahil her iki biçimde de değer girebilirsiniz. Milimetre ve inç arasında hızlı geçiş yapmanın yolu özellikler penceresinin alt kısmında {{ui:inspector.snapGrid}} yanındaki küçük **mm | in** anahtarıdır (tasarımda yapı taşları varsa veya **stud** birimi kullanılıyorsa üçüncü bir {{icon:BrickUnitIcon}} düğmesi belirir): tıpkı ayarlardaki gibi bu tasarım için birimi, tabla ızgarasını ve yakalama adımını değiştirir.

Aynı yerdeki {{ui:workspace.customSnapGrids}} altında kendi yakalama adımlarınızı ekleyebilirsiniz: örneğin DIP entegreler, pin başlıkları ve delikli plaket delikleri arasındaki aralık için "Pin aralığı 2,54 mm" veya klavye tuş aralıkları için 19,05 mm ile "MX Tuş Birimi" gibi bir ad ve milimetre cinsinden bir boyut girin. Ardından yakalama adımı menüsü bu ölçünün tam, yarım ve çeyrek katlarını (1 ×, ½ × ve ¼ ×) sunar; böylece şekilleri bir aralık, yarım aralık veya çeyrek aralık kadar taşıyabilirsiniz. Yalnızca ölçünün kendisini istiyorsanız yanındaki {{ui:workspace.customSnapGridParts}} işaretini kaldırın; menüde yalnızca o tek adım yer alır. Özel adımlar tasarımla birlikte saklanır ve {{ui:workspace.makeDefault}} ile kaydedilir. Menü bunları standart adımlardan sonra, listedeki sırayla gösterir: bir öğeyi önündeki tutamaçtan sürükleyebilir, tutamacın yanındaki oklarla taşıyabilir veya {{ui:workspace.customSnapGridSort}} ile hepsini tek seferde küçükten büyüğe sıralayabilirsiniz.

{{ui:workspace.browserBackLeaves}}: tarayıcının Geri düğmesi tasarımdan başlangıç sayfasına götürür. Eğilebilen bir tekerlek veya farenin yan düğmesi sizi yanlışlıkla tasarımdan atıyorsa kapatın; o zaman Geri tasarımı açık tutar, ana sayfa düğmesi ise çıkmaya devam eder. Görünümü kaydırmak için orta düğmeyi basılı tuttuğunuz sürece Geri her durumda yok sayılır.

{{ui:workspace.cornerRulerColor}}: bu tarayıcıdaki her tasarımda gönyenin kolları, ölçü çizgileri ve tutamaçları bu rengi alır. Kendi renginizi seçmezseniz açık temalarda kahverengi, koyu temalarda turuncudur; renk alanındaki yuvarlak ok bunu geri getirir.

{{ui:workspace.startWithCornerRuler}}: bu tarayıcıdaki her yeni tasarım orijinde bir gönye ile başlar, bkz. [Ölçüm ve notlar](chapter:measuring-and-notes). Mevcut tasarımlarınız olduğu gibi kalır ve bir tasarımdan kaldırdığınız gönye kaldırılmış olarak kalır. Bunun altında {{ui:workspace.startCornerRulerPlace}}, {{ui:workspace.startCornerRulerPlace.origin}} veya {{ui:workspace.startCornerRulerPlace.plateCorner}} seçeneklerini sunar: ikinci seçenekte gönye, tasarımın baskı tablasını kapsayacak şekilde köşesi sol önde yer alır.

### Çalışma düzlemi: tabla ve yazıcı

{{ui:workspace.printer}} çalışma düzlemini yazıcınızın baskı tablasına göre boyutlandırır ve sınırların dışına taşan gövdeleri işaretler, bkz. [Yazdırma](chapter:printing). {{ui:workspace.showPlateLabels}} tablanın üzerine tasarımın adını, bir yazıcı seçilmişse yazıcının adını ve baskı hacmini de yazar.

{{ui:workspace.printerPlay}}, yazıcınızda basılmış bir pimin basılmış bir delik içinde dönebilmesi için kenar başına gereken boşluk payıdır. {{ui:workspace.fitTestMake}} bunu ölçen uyum testini tablaya yerleştirir; yeni kapakların, somunların, dişli deliklerin ve birbirine geçen diğer şekillerin, {{ui:editor.tool.split}} bağlayıcılarının ve boşluk kontrolünün boşluğu bundan sonra bu değeri temel alır, bkz. [Yazdırma](chapter:printing). Bu değer tasarımda değil, bu tarayıcıda saklanır.

{{ui:workspace.size}}, milimetre veya seçtiğiniz birim cinsinden {{ui:workspace.width}} ve {{ui:workspace.length}} değerleriyle tablaya kendi istediğiniz boyutu vermenizi sağlar. Izgara her zaman orijinden geçer; bu nedenle tablanın boyutu ne olursa olsun daha belirgin çizgiler eksenlerin üzerinde kalır.

### Çalışma düzlemi: ızgara

{{ui:workspace.showGrid}} tabladaki ızgarayı gösterir veya gizler. {{ui:workspace.gridBlockSize}} çizgilerin aralığını, {{ui:workspace.gridMajorEvery}} ise daha koyu çizginin her 5 veya 10 ızgara adımında bir gelmesini belirler; {{ui:workspace.gridMajorColor}} bu çizgiye özel bir renk verir ve tabla kenarlığı da aynı rengi alır; {{ui:workspace.showAxes}} kapalıyken merkez artısı da bu rengi alır. {{ui:workspace.gridColor}} ise normal çizgilerin rengidir.

Tinkercad'de olduğu gibi yakınlaştırdıkça her ızgara çizgisi kalınlaşır ve uzaklaştırdıkça görünür kalır. Bu size fazla geliyorsa {{ui:workspace.gridLinesGrow}} seçeneğini kapatın; çizgiler çizimde olduğu gibi her yakınlaştırma düzeyinde bir piksel kalınlığında kalır.

Örneğin rengi tabla rengiyle aynı yapıldığı için ızgara kaybolduysa, {{ui:workspace.workplane}} bölümünün sonundaki {{ui:workspace.resetGrid}} görünürlüğü, renkleri, aralığı ve çizgi kalınlığını hem burada hem de {{ui:workspace.makeDefault}} ile kaydedilen varsayılanda standart değerlerine döndürür.

### Şekil varsayılanları

{{ui:workspace.shapeDefaults}} altında {{ui:workspace.shape}} ile bir şekil seçip eklendiğinde nasıl başlayacağını belirlersiniz: rengi, genişliği, uzunluğu ve yüksekliği. Renk, şeklin özelliklerindeki {{ui:inspector.saveDefaults}} seçeneğinin sakladığı renkle aynıdır. {{ui:workspace.useAppDefaults}} şekli uygulamanın başlangıç ayarlarına geri döndürür. Kendine özgü ayarları olan şekiller bunları {{ui:workspace.shapeDetails}} altında gösterir. Değerler tabladaki mevcut şekillere değil, yeni eklenen şekillere uygulanır. {{ui:workspace.customLimit}}, tutamaçların ve özelliklerin o şekli en fazla ne kadar büyütebileceği için kendi üst sınırınızı belirlemenizi sağlar; boş bırakılırsa olağan sınırlar geçerli kalır.

### Kaydedilen geçmiş

{{ui:workspace.history}} altındaki {{ui:workspace.savedHistory}} kaydırıcısı, bir tasarımı kaydettikten veya yeniden açtıktan sonra Geri Al için kaç tamamlanmış işlemin saklanacağını belirler. Varsayılan değer bir tasarımda 100 işlemdir. Daha düşük bir sınır, tasarımın daha eski geri alma adımlarını kalıcı olarak siler.

## layerling yavaşladığında

layerling her şeyi tarayıcınızda hesaplar ve çizer. Bu nedenle eski bir bilgisayarda, zayıf bir ekran kartıyla veya birden fazla büyük ekranda görünüm ağırlaşabilir. Şunlar yardımcı olur:

- {{ui:workspace.appearance}} altındaki **{{ui:workspace.fastMode}}**, görünüme en çok yük bindiren her şeyi tek seferde kapatır: gölgeler, tüm gövdelerdeki kenar çizgileri ve kamera ataleti. Ayrıca görünümü yalnızca ekranın kendi çözünürlüğünde çizer; bu da yüksek çözünürlüklü ekranlarda dört kata kadar daha az piksel demektir. Kendi ayarlarınız korunur ve bu modu kapattığınız anda yeniden geçerli olur.
- **Kamera dönmeye devam ediyor:** Döndürdükten sonra fareyi bıraktığınızda görünüm kısa bir süre daha döner ve yumuşakça yavaşlar. Bu bir takılma değil, bilerek yapılmış bir davranıştır. Tinkercad veya Fusion 360'a alışıksanız, {{ui:workspace.controls}} altından {{ui:workspace.cameraInertia}} seçeneğini kapatın; görünüm hemen durur.
- **Tekli anahtarlar:** Hızlı mod olmadan yalnızca {{ui:workspace.showShadows}} veya {{ui:workspace.edgeLines}} seçeneklerini de kapatabilirsiniz.
- **Ekran kartını kullanın:** Chrome'da `chrome://gpu` (Edge'de `edge://gpu`) adresini açın. "WebGL" yanında "Hardware accelerated" yazmalıdır. "Software only" yazıyorsa tarayıcı ayarlarında donanım hızlandırma kapalıdır. Windows'ta ayrıca Ayarlar → Sistem → Ekran → Grafikler altından tarayıcı için "Yüksek performans" seçeneğini belirleyebilirsiniz; böylece işlemcideki zayıf grafik birimi yerine gerçek ekran kartı kullanılır.
- **Büyük içe aktarılan ağları sadeleştirin:** Yüz binlerce üçgenden oluşan bir model her görünümü yavaşlatır. Bunu nasıl seyrekleştireceğiniz dosyalarla ilgili bölümde, "İçe aktarılan bir ağı sadeleştirme" başlığı altında anlatılmaktadır.
- **Diğer sekmeleri kapatın:** Açık her layerling sekmesi ve diğer her 3D sayfası aynı ekran kartını paylaşır.
