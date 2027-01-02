---
title: Metin ve kavisli yazı
summary: Sekiz yazı tipinde veya kendi yazı tipinizle kabartma ya da oyma yazılar; isterseniz madeni para, kapak veya yüzük üzerinde olduğu gibi dairesel bir yay ya da kendi çizdiğiniz bir eğri boyunca.
---

## Metin ekleme

Şekil kütüphanesinden {{ui:shape.text}} öğesini seçip yerleştirin. Sağdaki {{ui:prop.text}} alanına ne yazılacağını girin. Aşağıdaki ayarlar kullanılabilir:

- **{{ui:prop.font}}:** Sekiz yazı tipi mevcuttur: Multilanguage, Sans, Serif, Script, Monospace, Rounded, Stencil (düz çizgilerden oluşan harfler) ve Japanese (Zen Maru Gothic). Yeni metin Sans ile başlar. ä, ö, ü, é gibi aksanlı harfler ve € işareti her yazı tipinde bulunur; kana, yaygın kanjiler ve 澤, 槇, 檜 gibi isimlerde geçen nadir kanjilerin birçoğu da öyledir: Japonca bir isim her yazı tipinde ve isimlikte çalışır. Japonca harfler, bir metin bunlara ilk kez ihtiyaç duyduğunda indirilir (nadir kanjiler ikinci bir dosyada bulunur ve yalnızca metinde bir tanesi varsa indirilir); bu nedenle böyle bir metin bir anlığına soru işaretleri gösterir. Daha sonra bilgisayarda saklanırlar, böylece Japonca o andan itibaren çevrimdışı da çalışır. Çince de çalışır: 说明书 ve 說明書 gibi basitleştirilmiş ve geleneksel karakterler Resource Han Rounded yazı tipinden gelir ve aynı şekilde yalnızca metnin ihtiyaç duyduğu ek dosyalardan indirilir. Kendi yazı tipleriniz bunların üzerine eklenir, aşağıdaki [Kendi yazı tipleriniz](#your-own-fonts) bölümüne bakın. Her yeni metnin başka bir yazı tipiyle, kendi yazı tipinizle de, başlaması için onu bir metinde seçin ve {{ui:inspector.saveDefaults}} düğmesine tıklayın.
Seçilen yazı tipinde bir karakter yoksa ve yerine soru işareti çiziliyorsa {{ui:prop.font}} altında eksik karakterler gösterilir.
- **{{ui:nameTag.letterSize}}:** Yukarıdan bakıldığında harflerin tabladaki boyutu, X ve Y yönünde; büyük bir harfin altından üstüne kadar ölçülür. Seçili metnin yanında da yazar: başka bir boyut yazmak için orada üzerine tıklayın. Kaydırıcı 60 mm'ye kadar gider; 400 mm'ye kadar daha büyük harfler doğrudan yazılabilir.
- **{{ui:prop.height}}:** Harflerin Z yönündeki kalınlığı: yüzeyden bu kadar dışarı çıkarlar.
- **{{ui:prop.bevel}}:** Daha yumuşak görünmeleri için harf kenarlarını yuvarlatır. {{ui:prop.segments}} ile kaç adımda yuvarlanacağını belirlersiniz.
- **{{ui:nameTag.letterEdge}}:** Harflerin üst kenarını, tıpkı bir isimlikteki gibi yuvarlatır veya pahlar: {{ui:nameTag.edge.none}}, {{ui:nameTag.edge.round}} veya {{ui:nameTag.edge.chamfer}}; bunun için {{ui:nameTag.letterEdgeSize}} kullanılır (başlangıçta 0,4 mm, en fazla metnin yüksekliği kadar ve 5 mm'ye kadar). {{ui:prop.bevel}} ayarından daha ileri gider, ancak yalnızca harf çizgilerinin genişliği kadar: bir çizginin boyutun iki katından daha ince olduğu yerlerde kenar daha dar bir üst yüzeyle sonlanır. Alt yüzey düz kalır, böylece tek tek harfler sonradan yapıştırılabilir. Bir STEP dosyasında böyle bir kenar küçük düz yüzlerden oluşur. Bir kenar seçildiğinde {{ui:prop.bevel}} yerine geçer.
- **{{ui:prop.textEdgeSide}}:** Bir kenar seçildikten sonra görünür: {{ui:prop.textEdgeSide.top}} (varsayılan; yukarıdaki gibi alt yüzey düzdür), {{ui:prop.textEdgeSide.bottom}} veya {{ui:prop.textEdgeSide.both}}. Alt seçenek, başka bir gövdeden içe gömülü harfler kesmek için delik olarak kullandığınız bir metin içindir: kesim derinliği kadar büyük bir {{ui:nameTag.edge.chamfer}}, her harfe V şeklinde bir oluk verir; bu da yan duvarda bile köprüleme olmadan basılır. Bir çizginin boyutun iki katından daha ince olduğu yerlerde kesim, V şeklindeki bir freze ucunda olduğu gibi yalnızca daha sığ kalır; baskı tablası üzerinde duran katı bir metinde ise böyle bir çizgi havada başlardı ve alan bunu belirtir. {{ui:prop.textEdgeSide.both}} ile her kenar en fazla metin yüksekliğinin yarısı kadar olur (yine en fazla 5 mm). Alttaki bir yuvarlatma tablada çıkıntı yapar, bu nedenle orada {{ui:nameTag.edge.chamfer}} daha temiz basılır. İsim etiketinin katmanları kenarlarını üstte korur.
- **Uzunluk:** Bir metin en fazla 250 karakter alabilir. Harfler boyutlarını korur ve satır gerektiği kadar uzar; daha kısa yapmak için harfleri küçültün. {{ui:nameTag.letterEdge}} en fazla 40 karakterlik bir metinde çalışır, çünkü daha uzun bir metinde oluşturması dakikalar sürer.
- **Boyut:** Satırın uzunluğunu ve genişliğini herhangi bir şekilde olduğu gibi ayarlarsınız. Tutamaçları sürükleyin veya ölçüleri yazın.
- **{{ui:prop.textSpacing}}:** Yazı tipinin kendi boşluğunun üzerine eklenen harfler arası boşluk, harf boyutunun yüzdesi olarak belirtilir: 0 değeri yazı tipinin belirlediği gibi bırakır, bunun üzerindeki değerler harfleri birbirinden uzaklaştırır, altındaki değerler (-50'ye kadar) yakınlaştırır; kendi yazı tiplerinizde buna sıkça ihtiyaç duyulur. Harfler boyutlarını korur ve kutu hem düz hem de kavisli metinde satırı takip eder. Bu aralık, harfleri birbirine bitişen Arapça ve İbranice için uygulanmaz.
- **{{ui:prop.textStretch}}:** Başlangıçta kapalıdır: harfler oranlarını korur ve çerçevenin ortasında durur; bu nedenle kelimenin gerektirdiğinden daha geniş veya daha derin çekilmiş bir çerçeve harflerden büyük kalır. Açtığınızda harfler her iki yönde de tüm çerçeveyi dolduracak şekilde uzatılır: Tinkercad'de olduğu gibi büyük bir harf daha alçak veya daha dar yapılabilir. Düz metin içindir; kavisli metnin kendi harf boyutu vardır.
- **{{ui:prop.textKerning}}:** AY, AV, LT veya To gibi aralarında fazla boşluk bırakan harf çiftlerini, kendi yazı tipleriniz de dahil olmak üzere her yazı tipinde harflerin şekillerinden ölçerek birbirine yaklaştırır. Yeni metinlerde açık başlar; bu özellik yokken oluşturulmuş metinlerde kapalıdır, böylece kayıtlı bir tasarımda hiçbir şey yerinden oynamaz. Harfler boyutlarını korur ve kutu buna uyar. Düz ve kavisli metinde çalışır; dikey metinde, Arapçada, İbranicede, Japoncada, Çincede veya Korecede çalışmaz.
- **{{ui:prop.textVertical}}:** Bir kapı kasasındaki tabela veya bir kalem boyunca uzanan isim için harfleri yukarıdan aşağıya, her biri dikey bir sütunun ortasında olacak şekilde üst üste dizer. Kutu dik konuma döner ve harfler boyutlarını korur; aralarındaki boşluğu {{ui:prop.textSpacing}} belirler. Kavisli metinde harfler dairenin sol tarafı boyunca her biri dik duracak şekilde bir sütun oluşturur; {{ui:prop.textInwardColumn}} sütunu sağ tarafa alır.

![Bir metnin ayarları: metnin kendisi, yazı tipi, harf boyutu ve yüksekliği, altında daha fazla alan.](shot:text-settings)

Metin başlangıçta tek bir gövdedir. Harfleri ayrı ayrı işlemek isterseniz {{ui:inspector.separateParts}} düğmesine tıklayın. Böylece her harf kendi başına bir şekil olur.

**Tek harfler bir çizgide:** {{ui:nameTag.letterSize}} büyük bir harfin yüksekliğidir; çalışma düzlemindeki ölçüler ise harflerin çevresindeki çerçeveye aittir. Bu yüzden aynı harf boyutunda “a” harfinin çerçevesi “b” veya “g” harfininkinden alçaktır. Ayrı metinler olan harflerin birbirine uyması gerekiyorsa çerçevelerine aynı ölçüyü vermek yerine hepsini seçin ve sağdaki panelde {{ui:nameTag.letterSize}} değerini ayarlayın. Aynı paneldeki {{ui:inspector.alignBaseline}} ardından seçili metinleri tek bir yazı çizgisine yerleştirir, “g” harfinin kuyruğu çizginin altına iner. Kilitli metin yerinde kalır, yoksa ilk seçilen kalır. Her seferinde bir sıra üzerinde çalışın.

**Birden fazla satır:** Bir metin tek bir satır içerir. Birden fazla satırlı bir tabela veya plaka için ayarların altındaki {{ui:textBlock.title}} kartını açın: {{ui:textBlock.lines}} altına satırları yazın, {{ui:textBlock.align}} ({{ui:textBlock.align.left}}, {{ui:textBlock.align.center}} veya {{ui:textBlock.align.right}}), {{ui:textBlock.gap}} ve {{ui:textBlock.step}} değerlerini seçin - %80 değerinde her satır bir üstündekinden beşte bir oranında daha küçüktür. Düğme, her satırı bir üstündekinin altında, bu metnin yazı tipi, yüksekliği ve dolgusuyla ayrı bir metin haline getirir; ilk satır bu metnin yerini alır. Sonrasında her satıra kendi boyutu, yazı tipi veya rengi verilebilir. Daha hızlısı: {{ui:prop.text}} alanında [[Alt]]+[[Enter]], kartı imlecin bulunduğu yerde yeni bir satırla açar. Kartta tek bir satır varsa {{ui:textBlock.changeText}} metnin kendisini değiştirir.

Düz veya kavisli metinlerin kenarları da pahlanabilir veya yuvarlatılabilir, bkz. [Kenarları kırma ve gövdeleri oyma](chapter:edges-and-hollowing). Harflerin çizgileri dar olduğu için 0,2 ila 0,5 mm gibi küçük ölçüler kullanın.

## Kendi yazı tipleriniz

{{ui:prop.font}} altındaki liste, seçmeden önce nasıl görüneceklerini görebilmeniz için her yazı tipini kendi harfleriyle ve metninizin kelimeleriyle çizer. Aşağıdaki pencerede yazı tipleri adlarını kendi harfleriyle gösterir. Listede ok tuşları ve [[Enter]] çalışır; bir harf tuşuna basıldığında o harfle başlayan bir sonraki yazı tipine atlanır.

Yerleşik sekiz yazı tipinin yanı sıra kendi yazı tiplerinizden herhangi birini kullanabilirsiniz: bilgisayarınızdan bir yazı tipi dosyası veya Chrome ve Edge'de bilgisayarınıza yüklü bir yazı tipi. {{ui:prop.font}} listesinin altındaki {{ui:font.manage}} öğesini seçin. {{ui:font.title}} penceresi açılır.

- **{{ui:font.addFile}}** bir TrueType dosyası (`.ttf`), OpenType dosyası (`.otf`) veya WOFF dosyası (`.woff`) kabul eder. Dosyayı doğrudan pencerenin içine de sürükleyebilirsiniz.
- **Windows'ta** yüklü yazı tipleri Fonts klasöründe (`C:\Windows\Fonts`) bulunur. Tarayıcının dosya iletişim kutusu bu klasörü gizler. Bunun yerine Gezgin'de açıp yazı tipini {{ui:font.title}} penceresine sürükleyin. Yalnızca sizin için yüklü olan yazı tipleri `%LOCALAPPDATA%\Microsoft\Windows\Fonts` konumundadır ve dosya iletişim kutusu bunu da gösterir. Mac'te yazı tipleri `/Library/Fonts` ve `~/Library/Fonts` konumlarındadır.
- **{{ui:font.fromSystem}}** bilgisayarınızda yüklü olan yazı tiplerini listeler. İlk seferinde tarayıcı, layerling uygulamasının bunları okuyup okuyamayacağını sorar. Arama alanı bir yazı tipini hızlıca bulur, tek bir tıklamayla seçilir.

Bir metin seçiliyse yeni yazı tipini hemen alır. Aksi halde yazı tipi {{ui:prop.font}} altında {{ui:font.customGroup}} grubunda görünür ve penceredeki {{ui:font.use}} düğmesi bunu seçili metinlere uygular. Kendi yazı tipleriniz de yerleşik olanlar gibi çalışır: dairesel yay üzerinde metin, kenarlarda pahlar ve yuvarlatmalar ile STEP dışa aktarımı aynı şekilde çalışır. Bir yazı tipinde eksik olan harfler Sans yazı tipinden alınır.

### Arapça ve İbranice

Arapça, Farsça, Urduca ve İbranice sağdan sola yazılır: ilk harf sağda durur ve "Name عربي" gibi karışık bir metinde yalnızca Arapça kelime tersten ilerler, rakamlar her zamanki gibi kalır. Arapça harfler yazının gerektirdiği şekilde komşularıyla birleşir ve lam-elif bir bitişik harfe (ligatür) dönüşür. Bunun için bu harflere sahip bir yazı tipi gerekir; yerleşik yazı tiplerinde bunlar yoktur. Windows'ta Arial, Tahoma veya Segoe UI ya da Noto Naskh Arabic, Noto Sans Arabic veya Amiri gibi ücretsiz bir yazı tipi ekleyin. Sesli harf işaretleri (harekeler) ait oldukları harfin üzerine yerleşir. Dairesel yay üzerinde metin, dış hat, silüet, katmanlar ve isim etiketleri bununla da diğer tüm metinlerde olduğu gibi çalışır.

### Hangi tarayıcıda ne çalışır

| Tarayıcı | Yazı tipi dosyası seçme | Bilgisayardaki yazı tipi |
| --- | --- | --- |
| Bilgisayarda Chrome ve Edge, ayrıca yüklü layerling uygulaması | evet | evet, tarayıcı izin istedikten sonra |
| Firefox | evet | hayır |
| Mac'te Safari | evet | hayır |
| Tablet ve telefon | evet, cihazın dosyalarından | hayır |

Web sayfaları yüklü yazı tiplerini doğrudan okuyamaz. Bunun için yalnızca Chrome ve Edge'de izin vardır ve bu da yalnızca layerling.com üzerindeki gibi `https` üzerinden sunulan güvenli sayfalarda geçerlidir. layerling örneğin kendi sunucunuzda veya ev ağınızda bir Docker kurulumu olarak `http` üzerinden çalıştığında {{ui:font.fromSystem}} görünmez; bu durumda yazı tipini Gezgin'den sürükleyip bırakın. Diğer tarayıcılarda aynı sonucu elde etmek için yazı tipi dosyasını yazı tipleri klasöründen seçersiniz. Chrome veya Edge'de soruyu reddettiyseniz, adresin solundaki asma kilit simgesinin arkasındaki site ayarlarından yeniden izin verin.

layerling WOFF2 dosyalarını (neredeyse her zaman TTF veya OTF sürümü vardır), yazı tipi koleksiyonlarını (`.ttc`, tek dosyada birden fazla yazı tipi) veya renkli emoji yazı tiplerini okuyamaz. Çok büyük yazı tiplerinden layerling, önce yazı tipinin dilindeki yaygın karakterler olmak üzere 8000 karakter alır: basitleştirilmiş Çince bir yazı tipinden GB2312 karakterlerini, geleneksel Çince bir yazı tipinden Big5 karakterlerini, Japonca bir yazı tipinden kanjileri. Her iki Çince türü için yapılmış bir yazı tipi tarayıcının diline göre davranır. Değişken (variable) bir yazı tipi varsayılan ayarında, genellikle normal (regular) kalınlıkta okunur.

Başta el yazısı ve değişken yazı tipleri olmak üzere bazı yazı tipleri, bir harfi birbiriyle kesişen çizgilerden çizer. layerling, gövdenin basılabilir kalması için yazı tipini okurken bunları tek bir temiz dış hatta birleştirir. Bu tür harfler eğriler yerine çok kısa düz parçalardan oluşur; bu durum görünümde fark edilmez.

### Yazı tiplerinin saklandığı yer

Kendi yazı tipiniz **bu bilgisayardaki bu tarayıcıda** kalır. Başka bir tarayıcı veya başka bir bilgisayar, siz oraya da ekleyene kadar bu yazı tipini bilmez. Tarayıcının site verilerini temizlemek yazı tiplerini de siler. {{ui:font.title}} penceresindeki çöp kutusu simgesi bir yazı tipini tarayıcıdan kaldırır. Bir sonraki bölümde gösterildiği gibi tasarımlarınız bundan hiçbir şey kaybetmez.

### Kendi yazı tipinizle yapılan tasarımları paylaşma

Bir tasarım **yazı tipi dosyasını saklamaz**; yalnızca harflerinin boyutlandırılıp aralığının ayarlandığı A'dan Z'ye ve a'dan z'ye harflerin ve geçmişteki önceki adımlarda yer alanlar da dahil olmak üzere metinlerinin kullandığı diğer karakterlerin dış hatlarını saklar. Bir metinde "Café 2" yazıyorsa Latin harfleri, é ve 2 onunla birlikte taşınır. Bu durum bir tasarımın kaydedildiği her yöntem için geçerlidir: tarayıcıda, kendi sunucunuzda, bir `.lyl` dosyası olarak ve {{ui:myShapes.title}} içinde.

Yani:

- **Tasarım her yerde doğru açılır**, yazı tipinin bulunmadığı bir bilgisayarda bile. Metinler aynı görünür; taşınabilir, döndürülebilir, ölçeklenebilir ve kenarları yuvarlatılabilir.
- **Yeni harfler için yazı tipi gerekir.** Yazı tipine sahip olmayan biri tasarımın beraberinde getirmediği bir harfi yazarsa, layerling bunu Sans ile çizer. {{ui:prop.font}} altında yazı tipi bu durumda {{ui:font.fromDesign}} olarak işaretlenir. Yazı tipi dosyasını eklemek tüm harfleri geri getirir.
- **Dışa aktarımlar yalnızca geometri içerir.** STL, 3MF, OBJ, STEP ve SVG gövdeler ve dış hatlar içerir, yazı tipi içermez.
- **Eski layerling sürümleri** henüz kendi yazı tiplerini tanımaz ve bu tür metinleri Multilanguage olarak çizer.

**Lisanslar:** Yazı tipleri telif hakkıyla korunur ve lisansları onlarla neler yapabileceğinizi belirler. Gömülü harf dış hatları, PDF dosyalarının bir yazı tipinden aldığı şeyin aynısıdır ve çoğu lisans buna izin verir. Bir tasarım her zaman A'dan Z'ye ve a'dan z'ye harfleri taşır; bir PDF ise genellikle yalnızca kullandığı harfleri saklar. Ancak bazı ticari yazı tipleri tek tek harflerin bile aktarılmasını yasaklar. Kendi yazı tipinizle yaptığınız bir tasarımı paylaşmadan veya yayınlamadan önce yazı tipinin lisansını kontrol edin. Google Fonts'tan alınanlar gibi ücretsiz yazı tipleri (çoğunlukla SIL Open Font License kapsamındadır) endişe etmeden paylaşılabilir. Basılmış bir parça veya dışa aktarılmış bir STL için bunun bir önemi yoktur: bunlar artık hiçbir yazı tipi değil, yalnızca geometri içerir.

## Kabartma veya oyma

- **Kabartma:** Metni yüzeyin üzerine yerleştirin ve gövdeyle gruplayın. Bir rölyef olarak dışarı doğru yükselir.
- **Oyma:** Metni {{ui:inspector.hole}} olarak değiştirin, yüzeyin içine biraz girmesini sağlayın ve gövdeyle gruplayın. Böylece harfler oyulmuş olur.

Bir yan yüze yazı eklemek için önce çalışma düzlemini o yüze yerleştirin, bkz. [Görünüm ve çalışma düzlemi](chapter:view-and-workplane).

## Şablonlar: harflerin ortası için köprüler

Bir plakayı boydan boya kestiğinizde O, A ve B gibi harfler orta kısımlarını kaybeder: orta parça harfin içinde gevşek kalır ve düşer. {{ui:stencilBridges.title}} onu bir şablondaki gibi küçük köprülerle plakaya tutturur.

![Bir şablon: küçük köprüler B, O ve A harflerinin orta kısımlarını tutar.](shot:stencil)

1. Metni {{ui:inspector.hole}} olarak değiştirin, plakayı boydan boya geçmesini sağlayın ve gruplanmış olsun ya da olmasın ikisini birden seçin.
2. Şeridin {{ui:editor.section.splitShape}} grubundaki {{ui:stencilBridges.title}} öğesine tıklayın, seçime sağ tıklayın veya [[Ctrl]]+[[K]] ile bulun. Köprüler yerleştirilecekleri yerde turuncu renkte görünür.
3. {{ui:stencilBridges.width}} ve {{ui:stencilBridges.count}} değerlerini ayarlayın. {{ui:stencilBridges.height}} plakanın kalınlığıyla başlar; daha alçak köprüler, {{ui:stencilBridges.position}} ayarının belirttiği şekilde plakanın altıyla hizalı, ortada veya üstüyle hizalı durur. Sprey şablonunda üstte yer alan köprüler altlarında boya için yer bırakır.
4. {{ui:stencilBridges.apply}} köprüleri plakayla gruplar.

Her köprü sıradan bir kutudur: birini taşımak, silmek veya kendiniz bir tane eklemek için grubu açın. Metni daha sonra değiştirirseniz grubu seçip tekrar {{ui:stencilBridges.title}} öğesine tıklayın; yeni köprüler eskilerin yerini alır. Boydan boya geçmeyen, oyma olarak yapılmış bir metin köprü almaz, çünkü orada düşen bir parça olmaz. Lazer veya çizici için DXF ve SVG dışa aktarımı da aynı köprüleri ekler, bkz. [Dosyalar, kaydetme ve paylaşma](chapter:files-and-saving).

## Dış hat, silüet ve daha geniş

Bir metin mutlaka içi dolu harfler olarak oluşturulmak zorunda değildir. Özelliklerdeki {{ui:prop.textFill}}, Tinkercad ile aynı seçenekleri sunar:

- **{{ui:prop.textFill.filled}}:** harfler olduğu gibi.
- **{{ui:prop.textFill.outline}}:** yarısı içeride, yarısı dışarıda olacak şekilde harflerin dış hattı boyunca bir çizgi.
- **{{ui:prop.textFill.outer}}:** harflerin dış çevresi boyunca bir çizgi.
- **{{ui:prop.textFill.inner}}:** harflerin iç kısmında bir çizgi.
- **{{ui:prop.sketchFill.grow}}:** dolu harfler, her yönden çizgi genişliği kadar daha kalın; birbirine değen harfler tek parça halinde birleşir.
- **{{ui:prop.sketchFill.shrink}}:** dolu harfler, her yönden çizgi genişliği kadar daha ince; örneğin bir kakma parçanın boşluk payı için.

{{ui:prop.textFill.filled}} dışında bir seçenek seçildiğinde listenin hemen altında iki ayar görünür: {{ui:prop.sketchLineWidth}} çizginin ne kadar kalın olacağını ya da harflerin ne kadar genişleyip daralacağını, {{ui:sketch.strokeJoin}} ise köşeleri nasıl döneceğini belirler ({{ui:sketch.strokeJoin.round}}, {{ui:sketch.strokeJoin.bevel}} veya {{ui:sketch.strokeJoin.miter}}). Bunların altında {{ui:prop.sketchSilhouette}}, O, A veya e harflerindeki boşlukları dışarıda bırakır.

Dışarıda bir çizgi, ortalanmış bir çizgi veya {{ui:prop.sketchFill.grow}} seçildiğinde harfler boyutlarını korurken metnin kutusu büyür. {{ui:prop.sketchFill.shrink}} harflerden hiçbir şey bırakmazsa {{ui:prop.textFill}} altında bir uyarı görünür; böyle boş bir metin hiçbir şey kesmez ve dışa aktarımda atlanır. {{ui:prop.bevel}} ve {{ui:prop.segments}} yalnızca içi dolu harfler için mevcuttur.

## Katmanlar ve isimlikler

Çok renkli baskı için bir isimlik, katmanlardan oluşan bir metindir: üstte harfler, onların altında ikinci bir renkte biraz daha geniş aynı metin, en altta ise deliksiz bir plaka. layerling bunu tek tıkla oluşturur:

- **Yeni bir isimlik:** şekil kütüphanesinden {{ui:shape.nameTag}} öğesini seçip yerleştirin. Kırmızı bir kenarlık ve koyu renkli bir plaka üzerinde beyaz harflerle "İsim" yazar.
- **Bir metinden:** metni seçin ve ayarlarının en üstündeki {{ui:nameTag.makeLayers}} düğmesine tıklayın.

Etiketin tüm ayarları, ayarlar bölümünün en üstündeki {{ui:nameTag.title}} kartında yer alır:

- **{{ui:prop.text}}** ve **{{ui:prop.font}}**, kendi yazı tipleriniz de dahil. Etiket, kelimelerle birlikte büyür.
- **{{ui:nameTag.letterSize}}:** büyük harflerin mm cinsinden yüksekliği. Tüm katmanlar buna uyar ve hizalı kalır. Kaydırıcı 60 mm'ye kadar gider; 400 mm'ye kadar daha büyük harfler doğrudan yazılabilir.
- **{{ui:iconTag.iconWidth}}:** anahtarlık kulakçığı hariç, bitmiş etiketin en geniş noktasındaki mm cinsinden genişliği. Harfler buna uyacak şekilde büyür veya küçülür; bir katmanın ekstra genişliği harfleri olduğu gibi bırakır. Kavisli, esnetilmiş ve yukarıdan aşağıya metinlerde böyle bir alan bulunmaz. Kartın biraz altındaki satırda, kulakçık dahil {{ui:iconTag.finishedSize}} değeri gösterilir.
- **{{ui:nameTag.logo}}:** harflerin yanında bir firma veya kulüp logosu, örneğin bir yaka kartı için. {{ui:nameTag.logoAdd}} düğmesine tıklayın ve bir SVG, PNG veya JPG dosyası seçin; resim, simgeli etiketteki gibi çizgiye dönüştürülür. {{ui:nameTag.logoPlace}} onu harflerin {{ui:nameTag.logoPlace.left}}, {{ui:nameTag.logoPlace.right}} veya {{ui:nameTag.logoPlace.top}} tarafına koyar, {{ui:nameTag.logoSize}} uzun kenarını mm olarak belirler. Logo tek renkle basılır, {{ui:nameTag.layers}} içinde harflerin altında kendi satırı vardır ve harflerle aynı yüksekliktedir; alttaki katmanlar harfleri ve logoyu birlikte sarar, bitmiş genişlik logoyu da sayar. Yalnızca düz metin, dikey ya da eğri değil.
- **{{ui:prop.textVertical}}:** tüm katmanlarla birlikte harfleri alt alta getirerek etiketi dik konuma getirir.
- **{{ui:nameTag.twoLines}}:** ismi ilk boşlukta böler ve kelimeleri alt alta dizer, her satır ortalanır. Harfler boyutunu korur; tek kelimelik isim tek satırda kalır. Dik veya eğri yazı için değil.
- **{{ui:nameTag.plate}}:** harflerin altındaki her katmanı, harflerin dış çizgisini izlemek yerine tüm metni ve logoyu saran bir dikdörtgen yapar. Bir katmanın ek genişliği kenar boşluğunu belirler ve köşeleri yuvarlatır. Yalnızca düz yazı.
- **{{ui:nameTag.cable}}:** alt yüzde bir kanal; böylece etiket bir kabloya (USB, ağ) bastırılıp kablo etiketi olarak üzerinde kalır (Discussion #2887). {{ui:nameTag.cableDiameter}} kablonun kumpasla ölçülen çapıdır; yazıcının boşluğu eklenir. {{ui:nameTag.cableGrip}}, alttaki açıklığın kablodan ne kadar dar olduğudur: fazlası daha sıkı tutar ama takması zorlaşır. Kanal harflerin ortasının altında tüm uzunluk boyunca uzanır ve üstte 45°'lik bir sivri uçla biter; böylece etiket harfler yukarıda desteksiz basılır. Alt katman kanalın gerektirdiği kalınlığa getirilir ve çapın altındaki satır kalınlığı ve açıklığın genişliğini söyler. Yalnızca düz yazıda ve arka yüz yazısıyla birlikte değil.
- **{{ui:nameTag.layers}}:** yukarıdan aşağıya her katman için bir satır. Her satırda renk (renkli kareye tıklayın), katmanın harflerden ne kadar daha geniş olduğu, yüksekliği ve O ile A gibi harflerdeki boşlukları dolduran {{ui:nameTag.noHoles}} seçeneği bulunur. {{ui:nameTag.corners}}, daha geniş bir katmanın harflerin köşelerini nasıl döneceğini belirler: {{ui:nameTag.corner.round}}, {{ui:nameTag.corner.bevel}} veya {{ui:nameTag.corner.miter}}. En üst satır harflerin kendisidir. **+** en alta bir katman ekler, **–** en alttaki katmanı kaldırır. Bir etikette iki ila altı katman bulunabilir. Renkli kare, satırının altında temel renkleri açar; oradaki {{ui:inspector.custom}} seçeneği tarayıcının kendi renk seçicisidir.
- **{{ui:nameTag.keyring}}:** en alt katmana, anahtarlık halkası için yuvarlak uçlu ve delikli düz bir kulakçık ekler; kulakçık delikle birlikte büyür. Varsayılan 3 mm'lik delik, 6,5 mm genişliğinde ve 6,75 mm dışarı taşan bir kulakçık oluşturur; deliğin kenarı en alt katmanın kenarından 2 mm içeridedir. {{ui:nameTag.keyringDiameter}} ve {{ui:nameTag.keyringSide}} ayarlarını seçin: {{ui:nameTag.side.left}}, {{ui:nameTag.side.right}} veya {{ui:nameTag.side.top}}. {{ui:nameTag.side.free}} seçeneği deliği etiketten kaldırır ve yanına en alt katmanın renginde ve yüksekliğinde bağımsız bir {{ui:nameTag.keyringTab}} ekler: tutamaçlarıyla etiketin ihtiyaç duyduğu herhangi bir yere taşıyıp döndürebileceğiniz sıradan bir şekil. Yerine oturduğunda, özelliklerindeki {{ui:nameTag.keyringTabFix}} düğmesi onu bulunduğu yerde en yakın etiketin parçası hâline getirir: delik ulaştığı her katmandan geçer, kulakçık en alt katmanla birleşir ve kelimeler veya boyut değiştiğinde ikisi de harflerin o köşesine bağlı kalır. {{ui:nameTag.side.free}} yeniden seçildiğinde kulakçığı tekrar hareket ettirebilmeniz için olduğu yerden dışarı çıkarır. Delik temas ettiği her katmandan geçer ve kelimeleri, harf boyutunu veya yazı tipini değiştirdiğinizde kulakçık da birlikte taşınır. {{ui:nameTag.keyringAlong}}, kulakçığı bulunduğu kenar boyunca yukarı veya aşağı (üst kenar boyunca: sola veya sağa), kenardan ayrılacağı noktaya kadar kaydırır; 0 ortasıdır. Kenarın ortası, örneğin bir J harfinin yanında olduğu gibi bir boşluğa denk geldiğinde bunu kullanarak kulakçığı harfin dışarı uzanan kısmına taşıyın. {{ui:nameTag.keyring2}} etiketi her iki ucundan asmak için başka bir kenara ikinci bir kulak ve delik ekler; karşı kenarda başlar ve kendi {{ui:nameTag.keyringDiameter}}, {{ui:nameTag.keyringSide}} ile {{ui:nameTag.keyringAlong}} ayarlarına sahiptir. İki kulak aynı kenarda da durabilir, örneğin üstte: ikinci delik için aynı {{ui:nameTag.keyringSide}} ayarını seçin, ilk kulak kenarın başına, ikincisi sonuna gider ve etiket düz asılır; {{ui:nameTag.keyringAlong}} kaydırıcıları iki kulağın birbirine değeceği yerde durur.
- **{{ui:nameTag.letterEdge}}:** en üst katmandaki harflerin üst kenarını, baskıdan çıkan bir etiketin bitişi gibi yuvarlatır veya pah kırar: {{ui:nameTag.edge.none}}, {{ui:nameTag.edge.round}} veya {{ui:nameTag.edge.chamfer}}; yanında {{ui:nameTag.letterEdgeSize}} değeri yer alır (başlangıçta 0,4 mm, en fazla katman yüksekliği kadar ve 5 mm'ye kadar). Her yazı tipi için en fazla 40 karakterlik metinlerde çalışır. Kenar, harflerin ağ (mesh) yapısının bir parçasıdır; bu yüzden kenar aracı böyle bir metni mesh olarak alır ve bu kadar ince detaylara sahip bir metin için bu ağır bir işlemdir; bunun yerine kenarı buradan seçin. Bir STEP dosyasında bu kenar küçük düz yüzlerden oluşur.
- **{{ui:nameTag.flush}}:** tüm renklerin tek bir düz yüzeyde sonlanması için harfleri ve kenarlığı en alt katmanın içine gömer; etiketi baskı tablasına yüzü aşağı bakacak şekilde yazdırın. En alt katman taşıyıcıdır: yüksekliği tüm etiketin kalınlığını belirler. {{ui:nameTag.flushDepth}}, üzerindeki katmanların hep birlikte ne kadar derine ineceğini ayarlar; başlangıçta çoğu PLA için yeterli olan 0,8 mm değerindedir. Daha yarı saydam bir filament (PETG, bazı beyaz renkler) daha fazlasını gerektirir, bu nedenle bir deneme baskısı alın. Bu seçenek açıkken üst katmanların yükseklikleri gri renkte devre dışı görünür.
- **{{ui:tagBack.front}} | {{ui:tagBack.back}}:** kartın en üstündeki anahtar. {{ui:tagBack.back}}, kayıp bir anahtarlık için telefon numarası veya e-posta adresi gibi bilgileri alt yüze ekler: Enter yeni bir satır başlatır, satırlar ortalanır ve görünümü {{ui:tagBack.size}}, {{ui:tagBack.depth}} ve {{ui:tagBack.fill}} ayarlar. Harfler en alt katmanın içine gömülür ve etiketi yana doğru çevirdiğinizde düz okunacak şekilde aynalanır; {{ui:tagBack.back}} seçildiğinde baskı tablası ve görünüm aynı kalırken etiket olduğu yerde ters çevrilmiş olarak gösterilir. {{ui:tagBack.fill}} ile o renkte ayrı bir parça harfleri yüzeyle hizalı şekilde doldurur; bir 3MF dosyasında bu kendi başına ayrı bir parça ve renktir. Tek bir satır tam ortada kalır; oraya sığmayan iki veya daha fazla satır yukarı veya aşağı kaydırılır. Yine de sığmazsa harfler 2,5 mm'ye kadar küçültülür ve kart hangi yükseklikte olduğunu gösterir; bu durumda {{ui:tagBack.size}} en büyük sınırı belirtir. Yalnızca 2,5 mm'de bile sığmayan kısım kenarın 1 mm içinden kesilir ve kart bunu bildirir. {{ui:tagBack.font}} altında arka yüz için ayrı bir yazı tipi seçilebilir; bir isimlikte siz seçmediğiniz sürece arka yüz etiketin kendi yazı tipini kullanır (ilk seçenek {{ui:tagBack.fontSame}} şeklindedir). El yazısı bir yazı tipi e-posta adresini çok geniş yapıyorsa arka yüzde sade bir yazı tipi kullanmak işe yarar. Kavisli metinlerde arka yüz yoktur.

![Adın iki satırda dikdörtgen bir plaka üzerinde yer aldığı bir isimlik ve yanında İsimlik kartının ayarları.](shot:name-tag-plate)

![Ters çevrilmiş bir isimlik: telefon numarası ve e-posta adresi bulunan kartın Arka yüzü ve alt yüze gömülmüş metin.](shot:name-tag-back)

![Ters çevrilmiş bir isimlik: kablo için kanal alt yüzün tüm uzunluğunca uzanır; Kablo kanalı anahtarı ve kablonun çapı sağdaki karttadır.](shot:name-tag-cable)

Her değişiklik anında görünür. Etiket bir pakettir: tek parça hâlinde hareket eder ve her katman, dilimleyicinin çok renkli baskı için ihtiyaç duyduğu şekilde kendi renginde ayrı bir gövde olarak kalır. Tek bir katmanın kenarlarını yuvarlatmak veya pah kırmak için {{ui:group.editBundle}} düğmesine tıklayıp ilgili katmanı seçin, bkz. [Kenarları kırma ve gövdelerin içini boşaltma](chapter:edges-and-hollowing).

### Aynı anda birçok isimlik

İsimleri {{ui:textLayers.names}} alanına her satıra bir tane gelecek şekilde, en fazla yüz adet yazın. Alttaki düğme kaç etiket oluşturulacağını belirtir, örneğin "12 isimlik oluştur". Her etiket aynı katmanlara, harf boyutuna ve anahtarlık deliğine sahip olur ve bağımsız birer nesne olarak oluşturulur; ilkinin altında 5 mm aralıklarla sıralar hâlinde dizilirler. Düz bir metnin ayarlarının alt kısmında da isim listesi bulunur.

## Simge etiketleri

Simge etiketi, harfler yerine bir SVG simgesi içeren aynı etikettir: bir kalp, bir bulut, bir kulüp logosu. Üstte simge, altında ikinci bir renkte biraz daha geniş aynı dış hat, en altta ise deliksiz bir plaka.

![Bir simge etiketi: üstte bir kalp, ikinci bir renkte daha geniş bir kenar ve anahtarlık delikli plaka.](shot:icon-tag)

- **Yeni bir simge etiketi:** şekil kütüphanesinden {{ui:shape.iconTag}} öğesini seçin. Küçük bir pencere açılır: {{ui:iconTag.browse}} düğmesine tıklayın, bir SVG, PNG veya JPG dosyası seçin, resmi kontrol edin, etiketin (anahtarlık kulakçığı hariç en geniş noktasındaki) {{ui:iconTag.width}} değerini girin ve {{ui:iconTag.ok}} düğmesine tıklayın. Etiket, yeni bir isimlikle aynı katmanlara sahip olarak baskı tablasının ortasına yerleşir.
- **Bir çizim gövdesinden:** içe aktarılmış bir SVG veya kendi çizdiğiniz bir çizim gövdesinin ayarlarının en üstünde {{ui:nameTag.makeLayers}} düğmesi bulunur.

Ayarların en üstündeki {{ui:iconTag.title}} kartında şunlar yer alır:

- **{{ui:iconTag.replace}}:** etiketin üzerine başka bir dosyanın (SVG, PNG veya JPG) simgesini koyar; katmanlar ve genişlik olduğu gibi kalır.
- **{{ui:iconTag.iconWidth}}:** anahtarlık kulakçığı hariç, bitmiş etiketin en geniş noktasındaki mm cinsinden genişliği. Simge ve en alt katmanın üzerindeki katmanlar buna uyar ve hizalı kalır; daha geniş bir katman etiketi genişletmez, simgeyi küçültür.
- **{{ui:nameTag.layers}}:** isimlikteki satırların aynısı — renk, ne kadar daha geniş olduğu, {{ui:nameTag.corners}}, yükseklik ve {{ui:nameTag.noHoles}}, **+** ve **–**, iki ila altı katman. En üst satır simgenin kendisidir.
- **{{ui:nameTag.flush}}** ve **{{ui:nameTag.flushDepth}}:** isimlikteki gibi: simge ve kenarlık en alt katmanın içine gömülür ve tüm renkler tek bir düz yüzeyde sonlanır.
- **{{ui:tagBack.front}} | {{ui:tagBack.back}}:** isimlikteki gibi: alt yüzde örneğin bir telefon numarası gibi metin.
- **{{ui:nameTag.keyring}}:** isimlikteki gibi: her katmandan geçen bir anahtarlık deliği ve en alt katmanda simgenin ötesine uzanan yuvarlak uçlu bir kulakçık. {{ui:nameTag.keyringDiameter}} ve {{ui:nameTag.keyringSide}} boyutunu ve konumunu belirler; {{ui:nameTag.side.free}} seçeneği isimlikte olduğu gibi bağımsız bir kulakçık verir. Kulakçık simgenin dış hattına göre oluşturulur; bu nedenle çok girintili çıkıntılı bir simgede plakayla birleştiği yeri kontrol edin. {{ui:nameTag.keyringAlong}}, kulakçığı isimlikte olduğu gibi kenarı boyunca kaydırır.
- **{{ui:iconTag.count}}:** kaç adet etiket istediğiniz, 1 ila 100. {{ui:iconTag.fill}}, küçük logolar için tam bir tabla dolduracak şekilde sayıyı ayarlarda seçili yazıcının baskı tablasına göre hesaplar. Alttaki düğme bunları baskı tablasının ortasına 5 mm aralıklarla dizili olarak oluşturur; ilki etiketin kendisidir.

SVG dosyası kapalı dış hatlar gerektirir; yalnızca açık çizgilerden oluşan bir çizim etiket olamaz. Dolgusu bir çizgi olan bir çizim gövdesi bunu korur: o çizginin kapladığı alan simge olur.

**Bir resim (PNG veya JPG)** izlenerek dış hatta dönüştürülür ve önizleme bu dış hattı gösterir. {{ui:iconTag.part}} altında {{ui:iconTag.part.dark}} veya {{ui:iconTag.part.light}} kısımlarından hangisinin simge olacağını seçersiniz; başlangıçta arka plan olmayan kısım seçilir. Saydam arka planda üçüncü bir seçenek vardır, {{ui:iconTag.part.whole}}: rengi ne olursa olsun saydam olmayan her şey, içindeki çizgiler olmadan tek bir dolu şekil olur. Resimde saydamlık yoksa bu seçenek gri görünür. Saydam pikseller hiçbir zaman simgeye dahil edilmez. Yalnızca tek bir resim içeren bir SVG (örneğin Inkscape'in içe aktarılmış bir bit eşlemi kaydettiği gibi) de aynı şekilde izlenir. Dış hat pikselleri takip eder, bu nedenle küçük bir resim pürüzlü bir kenar verir: birkaç yüz piksel veya daha büyük resimler en iyi sonucu verir. {{ui:iconTag.replace}}, resimle birlikte aynı pencereyi açar; kısmı orada da seçersiniz. Çizilmiş bir SVG hemen etikete yerleşir.

## QR kodları

QR kodu, bir metni veya web adresini telefon kamerasının okuyabileceği bir desene dönüştürür: tabelada mağazanıza bir bağlantı, bardak altlığında Wi-Fi adı, anahtarlıkta bir telefon numarası.

Şekil kütüphanesinden {{ui:shape.qrCode}} öğesini seçin. Bir pencere açılır; imleç zaten metin alanındadır:

- **{{ui:qrCode.text}}:** kodun ne yazacağı. Enter kodu oluşturur, Shift+Enter yeni satır başlatır. Alanın altında mevcut alanın ne kadarının kullanıldığını görürsünüz; ö, ü gibi noktalı harfler ve diğer özel harfler iki bayt yer kaplar. Metin çok uzun olduğunda alan bunu bildirir.
- **{{ui:qrCode.errorCorrection}}:** L, M, Q veya H. Daha yüksek bir seviye, kodun bir kısmı kirlendiğinde veya çizildiğinde bile okunabilir (L yaklaşık %7, M %15, Q %25, H %30), ancak aynı metin için daha fazla modül gerektirir; dolayısıyla her modül küçülür. Başlangıçta M seçilidir.
- **{{ui:qrCode.style}}:** {{ui:qrCode.style.code}} yalnızca 4 mm yüksekliğinde kodu oluşturur. {{ui:qrCode.style.raised}}, kodu 3 mm kalınlığında beyaz bir plaka üzerine 1 mm yükseklikte, iki renkli bir paket olarak yerleştirir; böylece çok renkli baskıda kod koyu, plaka açık renkte basılır. {{ui:qrCode.style.engraved}}, kodu plakanın içine 1 mm derinliğinde oyar.
- **{{ui:qrCode.sizeBy}}:** tüm kodun {{ui:qrCode.sizeBy.width}} değerini (başlangıçta 40 mm) veya tek bir modülün boyutunu yazın; diğer değer aşağıda gösterilir. 0,8 mm'nin altındaki modüller için uyarı verilir. Bu, 0,4 mm'lik bir nozul için genel bir kılavuz kuraldır, kesin bir garanti değildir: yazıcı, malzeme, renkler ve telefonun tümü bunda rol oynar.
- **{{ui:qrCode.quietZone}}:** tarayıcılar kodun etrafında dört modül genişliğinde boş bir kenarlığa ihtiyaç duyar. Plakalı seçenekte bu kenarlık plakanın bir parçasıdır; yalnızca plaka daha büyük ve açık renkli bir yüzeyin üzerinde duruyorsa bunu kapatın. Tek başına kodun kendi kenarlığı yoktur: etrafındaki alanı boş bırakın.
- **Yükseklikler:** kodun yüksekliği veya plakalı seçenekte kod yüksekliği ya da oyma derinliği ve plaka kalınlığı.

![QR kodu penceresi: yazılan adres, altında hazır kod ve hata düzeltme düzeyi.](shot:qr-code)

Misafirlerin tarayarak ağa bağlandığı bir Wi-Fi kodu için ağı {{ui:qrCode.text}} alanına şöyle yazın: `WIFI:T:WPA;S:name;P:password;;`; S: sonrasına ağın adını, P: sonrasına şifresini yazın. WPA, WPA2 ve WPA3 için de geçerlidir; açık bir ağ için `T:nopass` yazın ve P: kısmını çıkarın. Ad veya şifre `\`, `;`, `,`, `:` ya da `"` içeriyorsa, bu karakterin önüne ters eğik çizgi koyun.

Önizleme, kodun oluşturulacağı hâlini gösterir. {{ui:qrCode.ok}} düğmesi onu baskı tablasının ortasına yerleştirir.

Kod da diğer herhangi bir gövde gibidir: taşıyın, döndürün, ölçeklendirin (genişlik ve derinliği aynı tutun, yoksa kod esner), gruplayın veya kendi parçanızın içine oymak için onu bir delik yapıp parçayla gruplayın. Ölçeklendirdiğinizde tüm kod ölçeklenir; her modül kare kalır.

Ayarlarının en üstündeki {{ui:qrCode.title}} kartı metni içerir. Metni değiştirip {{ui:qrCode.regenerate}} düğmesine tıklayın: kod bulunduğu yerde ve mevcut genişliğiyle yeniden oluşturulur. Hata düzeltme, sessiz bölge ve yapı seçildiği gibi kalır; farklı seçimler için kütüphaneden yeni bir kod oluşturun.

Kodu yazdırmadan önce ve yazdırdıktan sonra bir kez daha telefonunuzla tarayın. Açık zemin üzerine koyu renk en iyi şekilde okunur; koyu bir plaka üzerindeki açık renkli kod her telefon tarafından okunmaz.

## Işıklı harfler

{{ui:shape.lightLetters}}, ışıklı bir tabelanın parçalarını yapar: bir dükkânın adı, kafe için OPEN, yatağın üstünde bir çocuğun adı. Her harf, içi boş ve LED şeride yer olan bir kasaya ve bunun önüne gelen açık renkli bir kapağa dönüşür.

Şekil kütüphanesinden {{ui:shape.lightLetters}} öğesini seçin, kelimelerinizi {{ui:lightLetters.text}} alanına yazın ve bir yazı tipi seçin. Kendi yazı tipleriniz de olur; Enter yeni bir satır başlatır. Resim tabelayı yanarken gösterir: noktalar LED'lerdir, harflerin arasındaki açıklıklardan kablo geçer ve şeridiniz için fazla dar olan çizgiler kırmızıya döner. Resmin altındaki not bu harfleri belirtir ve şeridin hangi harf yüksekliğinden itibaren her yere sığdığını söyler.

![Işıklı harfler penceresi: yazılan kelime ve resimde, LED şeridin izlediği yolla birlikte yanan tabela.](shot:light-letters)

Metin yerine bir {{ui:lightLetters.source.outline}} da alabilirsiniz: önce kalp, eskiz ya da içe aktarılmış bir logo gibi düz bir gövde seçip {{ui:lightLetters.useSelection}} düğmesine tıklayın ya da bir SVG dosyası seçin.

- **{{ui:lightLetters.depth}}:** LED'ler kapağa çok yakınsa tek tek nokta olarak görünür. Kabaca bir kural: kapağın LED'lere uzaklığı, en az iki LED'in arasındaki kadar olmalıdır; metrede 60 LED için yaklaşık 17 mm, 120 LED için 8 mm. COB şeritlerde noktalar görünmez, bu yüzden daha yakın durabilirler. Resmin altındaki not bunu tabelanız için hesaplar.
- **{{ui:lightLetters.section.cover}}:** {{ui:lightLetters.cover.on}}, o zaman kenarı da ışık verir; ya da {{ui:lightLetters.cover.in}}, duvarla aynı hizada ve koyu bir kenarla. Beyaz ya da yarı saydam filamentle, 1–2 mm kalınlığında basın. {{ui:lightLetters.cover.fused}} seçeneği birden çok renkle basan yazıcılar içindir: kapak ve duvar tek parça çıkar, şeridi taşıyan arka panel ise arkadan bastırılarak takılır.
- **{{ui:lightLetters.clearance}}** ve **{{ui:lightLetters.grip}}:** Yazıcınızın boşluğunu [uyum testiyle](chapter:printing) ölçtüyseniz başlangıç değeri oradan gelir. Kapaktaki küçük nervürler onu yapıştırıcısız tutar. Önce tek bir harf basın: kapak çok sıkıysa boşluğu, gevşekse tutuşu artırın.
- **{{ui:lightLetters.section.strip}}:** Genişliğini seçin; çoğu 8 veya 10 mm'dir. Yatık şerit doğrudan kapağa ışık verir, ama sıradan bir şerit yana doğru bükülmez; bu yüzden kıvrımlarda onu işaretli yerlerinden kesin. {{ui:lightLetters.stripPlace.wall}} durduğunda her kıvrımı izler ve daha ince harflere de sığar. Bir oluk ya da alçak raylar nereye geleceğini gösterebilir. Kalp gibi geniş bir şekilde birkaç sıra hâlinde döşenir.
- **{{ui:lightLetters.section.mounting}}:** İlk harfte ya da her harfte kablo için bir delik, harften harfe açıklıklar ve arka panelde vida ya da anahtar delikleri. {{ui:lightLetters.base}} harfleri arkadan geçen bir çıtayla, konturlarını izleyen bir plakayla ya da bir dikdörtgenle birleştirir; bağlantı yoksa her harf ayrı bir gövdedir, bu da baskı tablasından büyük tabelalar için uygundur.
- **Kendi seçtiğiniz yerler:** Resimdeki mavi noktalar kablo deliği ile asma delikleridir. Birini istediğiniz yere sürükleyin ya da seçip ok tuşlarını kullanın. Bir duvara sürüklenen kablo deliği o duvardan dışarı açılır, böylece kablo yandan ya da alttan da çıkabilir. {{ui:lightLetters.addCable}} ve {{ui:lightLetters.addMount}} yeni bir delik ekler, çift tıklamak deliği kaldırır, {{ui:lightLetters.placesReset}} ise yerleri yeniden programa bırakır.
- **{{ui:lightLetters.section.stand}}:** Rafta ya da tezgâhta duran bir tabela için. {{ui:lightLetters.stand.each}} seçeneğiyle harfleri serbestçe dizebilirsiniz, {{ui:lightLetters.stand.linked}} yanlarındaki kırlangıç kuyruklarıyla birbirine kenetlenir, {{ui:lightLetters.stand.whole}} ise bütün kelimeyi taşır. Harfler arkadan, kapaklarla aynı boşluğu kullanan bir kırlangıç kuyruğuyla içeri kayar. Kaidenin içi boştur: kablo harfin altından aşağı iner ve alt kenardaki bir çentikten çıkar. {{ui:lightLetters.standScrews}} seçeneğiyle kaidede onu bir tahtaya sabitlemek için delikler açılır. Küçük resim kaideyi üstten gösterir; noktaları orada da sürükleyebilirsiniz.
- **{{ui:lightLetters.layout}}:** {{ui:lightLetters.layout.print}} seçeneği her parçayı dilimleyiciye hazır olarak yatık dizer. {{ui:lightLetters.layout.assembled}} seçeneği bitmiş tabelayı gösterir.

{{ui:lightLetters.ok}} düğmesi parçaları tam CAD gövdeleri olarak tek bir pakette oluşturur. 3MF veya STEP dosyasında bunlar ayrı gövdelerdir: kasalar koyu, kapaklar açık renklidir. Tabela ayarlarını saklar: özelliklerindeki {{ui:lightLetters.edit}} düğmesi pencereyi yeniden açar ve tabelayı durduğu yerde yeniden oluşturur.

Yapım için birkaç ipucu: koyu ya da siyah bir kasa ışığı içeride tutar; en parlak sonuç beyaz kapağın altındaki beyaz şeritle elde edilir. Şeridi kapakları bastırıp takmadan önce yerleştirin ve önceden deneyin. Yalnızca düşük gerilimli şeritleri (5, 12 veya 24 V) uygun bir güç kaynağıyla kullanın; basılmış bir kasada asla şebeke gerilimi kullanmayın. PLA yaklaşık 55 °C'de yumuşar; parlak şeritler, sıcak bir vitrin ya da dış mekân için PETG veya ASA daha iyi bir seçimdir.

## LED hortum tutucu

{{ui:shape.tubeHolder}} aynı pencereyi kapaksız bir tabela için açar: neon flex adıyla satılan esnek silikon LED hortumun içine bastırıldığı açık bir kanal. {{ui:lightLetters.form}} altında ikisi arasında geçiş yaparsınız, yani her kelime iki türlü de yapılabilir.

Düz bir cisim, bir SVG ya da bir metin seçin. Kapalı olmayan bir çizgi de olur: dolgusuz bir SVG ya da {{ui:sketch.strokeOn}} açık olan bir eskiz. {{ui:lightLetters.way}} kanalın şeklin kenarını mı yoksa çizgilerinin ortasını mı izleyeceğini belirler.

- **{{ui:lightLetters.tubeSize}}** ve **{{ui:lightLetters.proud}}:** 12 mm yüksekliğinde olup 4 mm dışarı taşan bir hortum, kanalında 8 mm derinde oturur.
- **{{ui:lightLetters.bend}}** ve **{{ui:lightLetters.corners}}:** fazla dar bükülen hortum kırılır ve orada karanlık kalır. Kanal onun için yuvarlatılır ya da hortum köşede kesilir. İkisinin de yetmediği yerde resim kırmızıdır ve altındaki not hortumun hangi boyuttan itibaren sığdığını söyler.
- **{{ui:lightLetters.endRoom}}** ve **{{ui:lightLetters.cutStep}}:** pencere kesilecek parçaları harf harf listeler. Hortumun kolları yoktur: çizgilerin buluştuğu yerde bir parça devam eder, öteki onun yanında biter.
- **{{ui:lightLetters.tubeClearance}}** ve **{{ui:lightLetters.grip}}:** önce kısa bir parça basın ve kendi hortumunuzla deneyin; aralarında milimetrenin onda birkaçı kadar fark olur.

Her parçanın kendi kabloları gerekir. Uçlarındaki deliklerden çıkar ve tabelanın arkasında birleştirilir. Önce hortumu alın: açıklamasında boyutu, bükülme yarıçapı ve nereden kesilebileceği yazar.

## Dairesel yay üzerinde metin

Yazının düz ilerlemesi yerine bir madeni paranın, kapağın veya yüzüğün kenarını takip etmesini mi istiyorsunuz? Bunun için {{ui:prop.textCurved}} ayarı vardır.

![Metin bir daireyi takip eder. Tüm harfler ortak tek bir çizgi üzerinde durur.](shot:curved-text)

Bu ayarı açtığınızda metin daire boyunca ilerler. Tüm harfler, normal metindeki gibi eşit aralıklarla aynı taban çizgisi üzerinde durur. Beş ayar vardır:

- **{{ui:prop.textRadius}}** (5 ila 5000 mm): Harflerin taban çizgisinin üzerinde ilerlediği dairenin yarıçapı. Harfler oldukları yerde kalır; yalnızca eğrilikleri değişir. Kaydırıcı 500 mm'ye kadar gider; daha büyük değerler alana yazılır.
- **{{ui:prop.textLetterWidth}}** (%25 ila %400): Her harfin kendi genişliğinin yüzdesi olarak ne kadar geniş çizileceği. 100'ün altında harfler daralır, üzerinde genişler; yükseklikleri aynı kalır ve kapladıkları yay onlarla birlikte büyür veya küçülür. Örneğin bir madeni para üzerinde uzun ve dar bir yazı için idealdir. Düz metinlerde bunu çerçeveyle {{ui:prop.textStretch}} ayarı yapar.
- **{{ui:prop.textFullCircle}}:** Daireyi kapatır: harfler tüm çevre boyunca eşit olarak dağıtılır, böylece son harf ile ilk harf arasındaki boşluk diğerleri arasındakiyle aynı olur. Tarih halkası ("1 2 3 … 31"), kadran veya ölçek için kullanılır. Metinde boşluklar varsa birleşim yerinde de bir boşluk bulunur. Birleşim yeri metnin ortasının tam karşısındadır; yerini değiştirmek için metni döndürün. Harfler boyutlarını korur, yalnızca daire için çok uzun olan bir metin küçültülür. Bu seçenek olmadan metin dairenin en fazla %84'ünü kaplar. {{ui:prop.textVertical}} için geçerli değildir.
- **{{ui:prop.textInward}}:** Metni dairenin üstünden altına taşır. Böylece harflerin üst kısımları merkeze bakar.
- **{{ui:prop.textFlipped}}:** Yalnızca harfleri ters çevirir, böylece metni diğer taraftan okuyabilirsiniz. Metin daire üzerindeki yerinde kalır.

Metin seçiliyken, ince mavi bir daire taban çizgisinin üzerinde yürüdüğü çemberi, ortasında küçük bir artıyla gösterir. Metni yuvarlak bir nesne üzerinde ortalamaya ve uygun bir yarıçap bulmaya yardım eder. Yarıçapı izler ve yalnızca göz için bir yardımdır, hiçbir zaman modelin parçası olmaz.

**Kutu harflere tam oturur.** Boyutu ve merkezi yazınınkilerdir; bu nedenle ölçüler, tutamaçlar, hizalama ve yazıcının baskı hacmine göre kontrol işlemlerinin tümü basılacak olan kısma göre yapılır. Dairesini kapatan bir metin ({{ui:prop.textFullCircle}}) dairenin merkezini kendi merkezi olarak korur: bir silindir veya halkayla ortalandığında onun üzerinde eş merkezli olarak durur. Bir tutamacı çektiğinizde yarıçap ve harf boyutu birlikte büyür, böylece yazı bozulmaz. Daha önce kaydedilmiş tasarımlardan gelen kavisli metinler bu kutuyla açılır; harfleri oldukları yerde kalır. Diğer herhangi bir kavisli metin, ayarlarındaki {{ui:inspector.textCentreOnCircle}} seçeneğiyle bir disk veya halkanın etrafına yerleşir: metni gövdenin üzerine koyup bu seçeneğe tıkladığınızda metin, dairesi o gövdeye ortalanacak şekilde taşınır.

> **İpucu:** Dairenin üst kısmında harfler taban çizgisinin dışında durur; {{ui:prop.textInward}} ile içte, başları merkeze dönük olarak dururlar. Yazının bir diske sığması için yarıçap ile harf boyutunun toplamı diskin yarıçapından küçük olmalıdır.

## Kendi eğrinizde metin

Yazı bir çember yerine bir dalgayı ya da bir parçanın dış hattını mı izlesin? Metnin ayarlarında {{ui:prop.textPath}} seçeneğini açın. Metin önce yumuşak bir dalgayı izler. {{ui:inspector.editTextPath}} düğmesine tıklayın ya da metne çift tıklayın; çizgi, çevresindeki diğer gövdelerle birlikte eskiz görünümünde açılır. Düz çizgiler, yaylar ya da eğrilerle dilediğiniz gibi çizin ve eskizi bitirin.

![Kendi dalgalı çizgisini izleyen bir metin, yukarıdan görünüş, ayarlarda Kendi eğrinizde anahtarı açık.](shot:text-path)

- Açık ya da kapalı, tek bir çizgi olmalıdır.
- Metin çizginin ortasında durur ve soldan sağa okunur. Kapalı bir çizgide dışarıdan saat yönünde ilerler, ortası üsttedir.
- **{{ui:prop.textPathUpright}}:** Harfler çizgiyle birlikte eğilmek yerine dik durur.
- **{{ui:prop.textPathOtherSide}}:** Metni çizginin diğer tarafına koyar; metin o zaman ters yönde ilerler.
- Çizgiye göre çok uzun olan metnin harfleri küçülür. Dar dönüşlerde harfler birbirine değebilir ya da üst üste binebilir; daha geniş bir dönüş ya da daha fazla {{ui:prop.textSpacing}} yardımcı olur.

Sözcükleri ya da harf boyutunu değiştirdiğinizde çizgi yerinde kalır. Yalnızca metin seçiliyken görünür ve hiçbir zaman modelin parçası değildir.

## Braille

{{ui:shape.braille}}, metni ISO 17049 standardına uygun kabartmalı İngilizce Braille noktalarına dönüştürür. {{ui:braille.grade}} alanından {{ui:braille.grade1}} (varsayılan, harf harf) veya {{ui:braille.grade2}} (İngilizce UEB kısaltmaları, gerektiğinde yüklenir) seçeneğini belirleyin. {{ui:braille.text}} alanına bir veya daha fazla satır yazın; büyük harf, rakam, rakamlardan sonra harf işaretleri ve noktalama işaretleri otomatik olarak eklenir. Ayrıca 6 noktalı Unicode Braille karakterlerini (`U+2800`–`U+283F`, `U+2800` boş hücre) her seçenekte doğrudan, tek başına veya normal metinle karışık olarak yapıştırabilirsiniz. 8 noktalı desenler (`U+2840`–`U+28FF`) ve desteklenmeyen diğer karakterler atlanır ve alanın hemen altında belirtilir. Bir çeviri programının ya da braille yazı tipinin yazdığı biçimde, zaten ASCII biçiminde braille (BRF) olan metni {{ui:braille.gradeAscii}} ile girin: her karakter bir hücre olur ve hiçbir şey çevrilmez.

![Braille levhası: metin, taban plakası üzerinde noktalar olarak; ayarlarda metin, derece ve taban plakası.](shot:braille)

Varsayılan ölçüler ISO 17049 değerleridir: 1,5 mm {{ui:braille.dotDiameter}}, 0,5 mm {{ui:braille.dotHeight}}, 2,5 mm {{ui:braille.dotSpacing}}, 6,0 mm {{ui:braille.cellSpacing}} ve 10,0 mm {{ui:braille.lineSpacing}}. ISO 17049 aralığının dışındaki bir değer engellemeden sade bir ipucu gösterir ve {{ui:braille.resetIso}} beş değeri de standarda döndürür.

{{ui:braille.plate}} açıkken (varsayılan) noktalar düz bir plaka (2 mm kalınlık, 3 mm kenar boşluğu) üzerinde yer alır ve son adımda modele yerleştirilebilir. Yalnızca çalışma düzlemi üzerinde duran ve dokunduğu yüzeyle birleşen noktalar için {{ui:braille.plate}} seçeneğini kapatın.

Braille standardını korumak için boyut tutamaçları noktaları asla esnetmez: {{ui:braille.plate}} açıkken genişlik veya derinliği sürüklemek ya da yazmak yalnızca o eksendeki plakayı değiştirir (nokta ızgarasından küçük olamaz, noktalar ortada kalır) ve yükseklik tutamacı yalnızca {{ui:braille.plateThickness}} değerini değiştirir. {{ui:braille.text}} düzenlenirken noktalar sığdığı sürece özel plaka boyutu korunur, gerekirse genişler; {{ui:braille.margin}} değiştirildiğinde dört kenarda eşit kenarlığa dönülür. {{ui:braille.plate}} kapalıyken boyut tutamaçları gösterilmez. 1200 noktaya kadar gövde küresel kubbeli tam bir CAD katısıdır; bu nedenle STEP dışa aktarımı ve kenar araçları doğrudan çalışır.

> **İpucu:** 0,4 mm nozülle ve plakayı noktalar yukarı bakacak şekilde tablaya düz yatırarak yazdırın — en pürüzsüz ve okunaklı noktaları böyle elde edersiniz.
