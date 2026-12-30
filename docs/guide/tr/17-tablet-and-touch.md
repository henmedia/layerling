---
title: Tablet ve dokunmatik
summary: Parmaklarla veya dijital kalemle çalışma: birden fazla gövde seçme, görünümü döndürme ve yakınlaştırma, uzun basma menüsü ve iPad'de bilinmesi gerekenler.
---

## Parmaklar ve dijital kalem

layerling, tablet tarayıcısında ve ana ekrandan bir uygulama olarak çalışır. Parmak, sol fare düğmesinin işlevini görür. Tablette bulunmayan üç şeyin — sağ fare düğmesi, Shift tuşu ve fare tekerleği — kendine özgü yolları vardır:

| Yapmak istediğiniz | Tablette |
| --- | --- |
| Bir gövde seçmek | Üzerine dokunun. |
| Birden fazla gövde seçmek | Bir gövdeye dokunun: sol altta yuvarlak bir düğme belirir. Buna dokunun; ardından dokunduğunuz her gövde seçime eklenir, seçili bir gövdeye tekrar dokunmak onu seçimden çıkarır. Boş alana dokunmak bir şeyi değiştirmez; düğmeye ikinci kez dokunmak bu modu sonlandırır ve seçimi temizler. Alternatif olarak parmağınızı yarım saniye sabit tutun, {{ui:contextMenu.selectMultiple}} seçeneğini seçin ve gövdelere sırayla dokunun. |
| Tüm gövdeleri seçmek | Parmağınızı boş alanda yarım saniye sabit tutun ve {{ui:contextMenu.selectAll}} seçeneğini seçin. |
| Sağ tık menüsünü açmak | Parmağınızı bir gövdenin veya boş alanın üzerinde yarım saniye sabit tutun. |
| Bir gövdeyi taşımak | Sürükleyin. |
| Bir gövdeyi boyutlandırmak, döndürmek veya kaldırmak | Çevresindeki küçük kareler ve oklar olan tutamaçlarını sürükleyin. Parmak bunları biraz yanından bile yakalar. |
| Görünümü döndürmek | Boş alanda tek parmağınızı sürükleyin veya görünüm küpünü sürükleyin. |
| Görünümü yakınlaştırmak | İki parmak: yaklaşmak için parmakları açın, uzaklaşmak için kıstırın. |
| Görünümü kaydırmak | İki parmağınızı birlikte kaydırın. |
| Seçimi temizlemek | Boş alana dokunun. Tek parmağın görünümü döndürdüğü {{ui:camera.touchRotate}} açıkken çalışmaz; {{ui:contextMenu.selectMultiple}} modundayken ise boş alana ilk dokunuş yalnızca modu sonlandırır ve seçimi olduğu gibi bırakır, bir sonraki dokunuş seçimi temizler. Özellikler sabitlendiğinde ({{ui:inspector.keepOpen}}), sabitlemeyi kaldırana kadar boş alana dokunmak seçimi korur. |

## Birden fazla gövde seçme

Shift tuşu olmadan, uzun basma menüsündeki {{ui:contextMenu.selectMultiple}} bilgisayardaki Shift+tıklama işlevini görür. Açık olduğu sürece ekranda bunu belirten bir mesaj görünür ve bir gövdeye her dokunuş onu seçime ekler veya seçimden çıkarır. Boş alana dokunmak veya klavyede [[Esc]] tuşuna basmak modu sonlandırır ve seçimi olduğu gibi bırakır. Bu sırada boş alandaki parmak yine görünümü döndürür. Ardından {{ui:editor.tool.group}}, {{ui:editor.tool.align}} veya taşıma işlemi seçtiğiniz tüm gövdeler üzerinde çalışır.

Aynı menüde dokunmatik ekranlar için [[C]] tuşunun karşılığı olan {{ui:contextMenu.carry}} bulunur. Bu durumda seçim, diğer gövdelerin yüzleri üzerinde parmağı takip eder; bir dokunuş seçimi eğimli olsa bile dokunduğunuz yüze yerleştirir ve tek bir dokunuş yeterlidir. Bu menü öğesi, komut aramasında (klavyede [[Ctrl]]+[[K]]) "yerleştir" veya "yüzeyde gezdir" ("set down" veya "cruise") aranarak da bulunabilir.

## Görünümü döndürme ve yakınlaştırma

Boş alanda tek parmak görünümü döndürür, iki parmak görünümü yakınlaştırır ve kaydırır. Bir gövdenin üzerinde başlayan parmak görünüm üzerinde değil, gövde üzerinde çalışır. Bunun yerine parmağın görünümü döndürmesini tercih ederseniz, görünüm çubuğundan {{ui:camera.touchRotate}} seçeneğini açın: böylece tek parmak, nereden başlarsa başlasın seçmek yerine görünümü döndürür. Bu anahtar yalnızca dokunmatik ekranlı bir cihazda görünür.

Sol üstteki görünüm küpünü sürüklediğinizde görünüm döner; yüzlerinden, köşelerinden veya kenarlarından birine dokunduğunuzda ise doğrudan o görünüme geçilir. Bkz. [Görünüm ve çalışma düzlemi](chapter:view-and-workplane).

## Tutamaçlar, küçük noktalar ve dijital kalem

Parmak ucu hedeflediği alanı kapatır. layerling, parmağın tutamaçlara, noktalara, çizgilere ve kenarlara fare işaretçisinden biraz daha uzaktan erişmesine olanak tanır, ancak dijital kalem daha hassastır. Bu durum, Apple Pencil veya S Pen gibi tabletin kalem olarak tanıdığı kalemler için geçerlidir. Kauçuk uçlu basit bir kalem ekran tarafından parmak olarak algılanır ve parmaktan daha hassas değildir; bu yüzden onunla parmakla çalışır gibi çalışın. iPad'de ekranın üzerinde havada tutulan bir Apple Pencil, fare işaretçisinin ipucunda yaptığı gibi kısa bir süre sonra küçük bir baloncuk içinde denetimin adını da gösterir. Böyle bir kalem, seçimin tutamaçlarını parmak mesafesinden değil, tıpkı fare gibi yalnızca bulundukları noktadan yakalar. Parmakla veya kalemle bir kaydırıcı yalnızca düğmesinden tutup yana sürüklediğinizde hareket eder: çubuğun başka bir yerinde başlayan bir kaydırma hareketi paneli kaydırır ve değeri olduğu gibi bırakır.

Bir seçimin çevresinde boyut tutamaçları, döndürme okları ve taşıma okları birbirine çok yakın durur; bu nedenle parmak kolayca yanlış olanı yakalayabilir. Görünüm çubuğundaki işaret eden el simgeli düğme, parmağın neler yapabileceğini sırayla seçer: her dokunuşta {{ui:camera.touchHandles.all}}, {{ui:camera.touchHandles.move}}, {{ui:camera.touchHandles.size}}, {{ui:camera.touchHandles.turn}} veya {{ui:camera.touchHandles.off}} seçenekleri arasında geçiş yapılır. Diğer tutamaçlar gizlenir; boyutlandırma veya döndürme ayarına getirildiğinde gövde üzerindeki parmak artık onu taşımaz, yalnızca seçer. {{ui:camera.touchHandles.off}} tüm tutamaçları gizler, böylece hiçbiri kazara yakalanmaz: gövde üzerindeki parmak onu yine taşır ve boyutlarını sağdaki alanlara yazarsınız. Tarayıcı bu seçimi hatırlar. {{ui:camera.touchRotate}} gibi bu düğme de yalnızca dokunmatik ekranlı bir cihazda görünür.

Çizim modunda {{ui:sketch.freehand}}, kalem veya parmakla kağıt üzerindeymiş gibi çizim yapar; kalemi veya parmağınızı kaldırdığınızda çizgi düzenleyebileceğiniz çizim noktalarına dönüşür, bkz. [Çizimler](chapter:sketches).

Çocuklar veya aceleci eller dokunduğunda gövdeler kayıyorsa ayarlardan {{ui:workspace.selectBeforeMoving}} seçeneğini açın: bu durumda bir gövdenin önce seçilmesi gerekir ve yalnızca bir sonraki sürükleme onu taşır.

## iPad veya iPhone'da

- **Uygulama olarak yükleyin.** Safari'de Paylaş simgesine dokunun ve "Ana Ekrana Ekle"yi seçin. Uygulama adres çubuğu olmadan kendi penceresinde açılır ve internet bağlantısı olmadan çalışır, bkz. [Çevrimdışı kullanım ve kurulum](chapter:offline-and-install).
- **Tasarımlarınız tarayıcıda saklanır** (kendi sunucunuzda layerling barındırıp bir sunucu klasörü kurmadığınız sürece). Hesap yoktur ve hiçbir şey yüklenmez. Safari'nin izlemeye karşı kendine özgü bir kuralı vardır: Safari'de yedi gün boyunca ziyaret etmediğiniz bir web sitesinin depoladığı verileri siler. WebKit belgelerinde belirtildiği gibi, Ana Ekrana eklenen bir web uygulaması bu kuraldan muaftır. Bu da uygulamayı Ana Ekrandan kullanmak ve önemli çalışmaları yedeklemek için bir neden daha sunar: başlangıç sayfasındaki {{ui:dashboard.backupAll}} tüm tasarımları tek bir dosyada paketler.
- **Dosyalar.** Safari, bir sayfanın dosyaya yalnızca indirme yoluyla yazmasına izin verir; bu nedenle {{ui:editor.export}} dosyayı Dosyalar uygulamasındaki İndirilenler klasörüne koyar ve klavyedeki [[Ctrl]]+[[S]] kısayolu dosyayı yeniden indirir; bkz. [Dosyalar ve kaydetme](chapter:files-and-saving).
- **Yedeklemeler.** {{ui:dashboard.backupAll}}, ZIP dosyasını paylaşım menüsüne aktarır; "Dosyalara Kaydet" seçeneği dosyayı seçtiğiniz bir klasöre yerleştirir.
- **Klavye gerekmez.** Her aracın şeritte bir düğmesi vardır ve bir sayı alanı ekran klavyesini açar. iPad'e bağlı bir klavye [klavye kısayollarını](chapter:shortcuts) da kullanılabilir hale getirir. Bir gövdenin yanındaki değer kutusu sayı alanını ikinci dokunuşta açar: ilk dokunuş yalnızca kutuyu işaretler, böylece üzerine kazara gelen bir parmak klavyeyi açmaz.

## Çocuklarla atölye çalışmaları

Burada parmaklar ve kauçuk uçlu kalemler aynı şekilde çalışır. İki ayar dersi kolaylaştırır: bir dokunuşun gövdeyi kazara hareket ettirmemesi için {{ui:workspace.selectBeforeMoving}} ve tek parmağın her zaman görünümü döndürmesi için {{ui:camera.touchRotate}}. Başlık satırının Yardım grubundaki soru işareti düğmesi {{ui:interactiveHelp.title}} özelliğini açar: bundan sonra herhangi bir düğmeye, alana veya tutamaca dokunmak onu açıklar ve aynı düğme veya [[Esc]] bu moddan çıkar.

Tüm bir sınıf için ayarlardan {{ui:workspace.simpleMode}} seçeneğini açın. Bu durumda şerit yalnızca atölyede kullanılan araçları (kopyala, yapıştır, çoğalt, sil, geri al, yinele, grupla, grubu çöz, aynala, pah kır, yuvarlat, oyuk aç, kapak, kurabiye kalıbı, esnek eklemler, yapboz, hizala, dışa aktar, ekler) tutar, şekil kitaplığı kısa bir liste sunar, düğmeler daha büyüktür ve başlangıç sayfası yalnızca tasarımları gösterir: haberler, karşılama metni, yardım düğmeleri ve layerling dışına giden bağlantılar yoktur. Açmak için tek bir dokunuş yeterlidir; kapatmak için ise onun yerini alan düğmeye iki saniye basılı tutmak gerekir. Sonu `?mode=simple` ile biten bir bağlantı bu modu açan cihaz için etkinleştirir, `?mode=full` ise tekrar kapatır. Bir sunucuda layerling çalıştıran kişi, `LAYERLING_SIMPLE_MODE=true` ile herkesi bu modda başlatabilir veya `always` ile herkes için sabitleyebilir; böylece programda bu moddan çıkacak bir anahtar bulunmaz; ayrıntılar için README dosyasına bakın. Ayrıca özelliklerdeki her sayı alanında − ve + düğmeleri görünür; böylece ekran klavyesini açmadan değerleri adım adım değiştirebilirsiniz.
