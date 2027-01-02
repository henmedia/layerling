---
title: 3B baskıya hazırlık
summary: Kendi yazıcınızı seçmek, bir parça sığmadığında uyarı almak ve parçayı doğru yönde yerleştirmek.
---

## Yazıcınızı seçme

Ayarları (başlık satırındaki dişli çark, {{ui:editor.workspaceSettings}}) açın ve {{ui:workspace.workplane}} bölümüne geçin. {{ui:workspace.printer}} altında Bambu Lab, Prusa, Creality, Anycubic, Elegoo ve daha birçok marka dahil 230'dan fazla yaygın modelin bulunduğu listeden yazıcınızı seçebilirsiniz.

![Bir yazıcı seçilmiş çalışma düzlemi ayarları. Baskı tablası ve maksimum baskı yüksekliği dilimleyici profilinden alınır.](shot:settings-workplane)

Bunun üzerine üç şey gerçekleşir:

- Çalışma düzlemi baskı tablasının boyutunu alır.
- Çalışma düzleminin köşesinde yazıcının adı ve baskı hacmi görünür. Yazı engel oluyorsa {{ui:workspace.workplane}} altındaki {{ui:workspace.showPlateLabels}} seçeneğiyle kapatabilirsiniz; aynı şey sol öndeki tasarım adı için de geçerlidir. Bambu Lab H2D, H2D Pro, H2C veya X2D ile tabla, iki nozuldan yalnızca birinin ulaştığı şeritleri de gölgeli gösterir.
- Bir şey sığmadığında layerling **uyarı verir**. Parçaları mesaj çıkmadan plakanın yanında tutmak için {{ui:workspace.workplane}} altında {{ui:workspace.warnBedOverhang}} seçeneğini kapatın; dışa aktarma yine de uyarır. Mesajdaki {{ui:status.bedOverhangOff}} de aynı işi yapar.

Yazıcı profillerinin çoğu OrcaSlicer'dan gelir. Yazıcı seçmeden çalışmayı tercih ederseniz {{ui:workspace.printerNone}} seçeneğini belirleyin. Çalışma düzleminin boyutunu elle de ayarlayabilirsiniz.

FLSun veya SeeMeCNC modelleri ya da Anycubic Predator gibi delta yazıcılar yuvarlak bir tablaya baskı yapar. Bu yazıcılardan biri seçildiğinde çalışma düzlemi de tabla genişliğinde yuvarlak olur ve bir gövde kenarın dışına taştığı anda fazla büyük sayılır. Yuvarlak bir gövde, etrafındaki sınırlayıcı kutuya göre değil kendi dış hatlarına göre ölçülür; bu nedenle neredeyse tabla kadar geniş bir silindir yine de sığar.

## Bir parça sığmadığında

Baskı tablasının kenarından taşan bir gövde işaretlenir. Bir mesaj size hangi kenarlardan ne kadar taştığını bildirir. Parça **çok yüksek** olduğunda da durum aynıdır: yükseklik, tıpkı dilimleyicinin modeli yerleştirdiği gibi en alttaki gövdeden itibaren ölçülür.

![Kutu, Bambu Lab A1 mini baskı tablasından daha geniş. Alttaki mesaj ne kadar taştığını gösteriyor.](shot:printer-overhang)

Uyarı çalışmanıza devam etmenizi engellemez. Parçanın çok büyük olduğunu ancak dilimleyicide fark etmemeniz için bir ipucudur. Çok büyük bir parça çoğu zaman bölünebilir: {{ui:editor.tool.split}} ile ikiye kesin ve iki yarıyı ayrı ayrı yazdırın.

Mesajdaki {{ui:status.bedOverhangMove}} düğmesi, yandan taşan gövdeleri diğer her şeyin çevresine, tablaya geri yerleştirir; [[Ctrl+Z]] geri alır.

Parçaları bilerek tablanın yanına park ediyorsanız mesajdaki küçük çarpı simgesine tıklayın. Uyarı yalnızca bu gövdeler için kaybolur. Bunlardan biri tekrar sığdıktan sonra yeniden dışarı taşınırsa ya da başka bir gövde taşarsa mesaj geri döner. Gizlenen gövdeler hiçbir zaman hesaba katılmaz; bu yüzden park edilen parçaları gizlemek de işe yarar.

## Parçayı doğru yerleştirme

Parçanın tablaya nasıl oturduğu sağlamlığını ve görünümünü belirler. {{ui:editor.group.arrange}} alanındaki iki araç bu konuda yardımcı olur:

- {{ui:editor.tool.layFlat}}: Bir yüze tıkladığınızda parça o tarafı alta gelecek şekilde yatar. Tek tıklamayla en iyi baskı yönü.
- {{ui:editor.tool.dropToWorkplane}} ([[D]]): Havada bir yerde duran parçayı çalışma düzlemine indirir.

Yön seçimi için birkaç temel kural:

- Büyük düz yüzler alta gelmelidir; tablaya en iyi şekilde yapışırlar.
- Uzun ve yük taşıyan parçaları, katmanlar yüke dik olmayacak şekilde yatırın. Katmanlar arası en zayıf yöndür.
- 45°'den daha dik sarkmalardan kaçının ya da dilimleyicide destek ekleyin.

## Sarkmaları bulma

Göz simgesinin yanındaki menüde ({{ui:editor.visibilityOptions}}), **Sarkmaları göster** sarkmaları açar. Aşağı doğru 45°'den daha dik bakan her yüz kırmızı ve beyaz taranır; yazıcının desteğe ihtiyaç duyacağı yerler burasıdır. Tablaya oturan yüzeyler temiz kalır. Böylece tasarlarken bir kürenin, kemerin veya yatay bir deliğin desteksiz basılıp basılamayacağını görürsünüz; [damla deliği](chapter:threads-and-mechanics) tam da bunun için tasarlanmıştır. Parçayı döndürün veya {{ui:editor.tool.layFlat}} ile başka bir yüzüne yatırın; tarama hemen güncellenir.

Yazıcınızın ne kadar dik açıyı kaldırabildiği ayarlarda {{ui:workspace.appearance}} altında belirlenir: 30° (temkinli) ile 70° (iyi parça soğutmasına sahip yazıcılar için) arasında. Başka bir gövdenin içinde kalan veya bir gövdeye yaslanan bir yüz yine taranmış görünebilir, ancak görünümün altındaki değerlerde ve baskı kontrolünde hesaba katılmaz; o gövdenin içi olarak basılır.

## Eğik bir parça için destek nervürleri

Örneğin 45° açıyla tek bir kenarı üzerinde eğik basılan bir parça çoğu zaman destek gerektirmez: yüzleri yeterince diktir. Ancak ince bir kenar üzerinde durduğundan devrilebilir. {{ui:supportRib.title}} parçayı yerinde tutar: oval bir taban üzerinde, alt yüzün küçük bir boşluk uzağında ince bir nervür durur ve minik köprüler parçayı bu nervüre bağlar. Önce parçayı kenarı üzerine çevirin ve tablaya oturtun.

![Alt yüzünün altındaki bir destek nervürüyle tutularak 45° açıyla dik basılan bir plaka.](shot:support-rib)

1. Parçayı seçin ve şeritteki {{ui:editor.section.splitShape}} grubundan {{ui:supportRib.title}} öğesine tıklayın, parçaya sağ tıklayın ya da [[Ctrl]]+[[K]] ile bulun.
2. Nervürün duracağı alt yüze tıklayın. Yüz aşağı bakmalı, eğimi 15° ile 75° arasında olmalı ve tablaya kadar ulaşmalıdır; nervür tıkladığınız noktadan yüz boyunca dik olarak aşağı iner. Parçanın alt kenarı yuvarlatılmış veya pahlıysa yüz tablanın en fazla 3 mm üzerinde bitebilir: yuvarlatmanın üzerindeki düz yüze tıklayın.
3. {{ui:supportRib.nozzle}}, {{ui:supportRib.layerHeight}} ve {{ui:supportRib.firstLayer}} değerlerini dilimleyicinizdeki gibi ayarlayın. Nervür iki nozul çizgisi kalınlığındadır, parçaya olan boşluğu yarım çizgidir; her köprü bir çizgi genişliğinde ve tam bir katman yüksekliğindedir ve baskının bir katmanı üzerine oturur, böylece dilimleyici onu temizce kırılıp ayrılan tek bir ince çizgi olarak basar. {{ui:supportRib.height}} nervürün yüz boyunca ne kadar yükseleceğini (varsayılan olarak yarı yol), {{ui:supportRib.bridgeSpacing}} ise tam katman cinsinden köprüler arasındaki mesafeyi belirler.
4. {{ui:supportRib.more}} altında kalınlık, boşluk, köprü genişliği ve taban kalınlığı (o zamana kadar nozul ve katman ayarlarını izlerler), ayrıca taban genişliği ile nervürün tabanla birleştiği yerdeki ve üst kısmındaki yuvarlatmalar elle ayarlanabilir. {{ui:supportRib.bridgeGap}} değeri 0'ın üzerine çıkarıldığında köprüler artık parçanın içine uzanmaz, katman içinde ölçülen bu mesafe kadar öncesinde durur: dilimleyici her birini ayrı bir yol olarak basar; bu yol çizginin ezilmesiyle parçayı tutar ve iz bırakmadan çıkar (0,4 mm nozul için yarım çizgi olan 0,2 mm iyi bir başlangıçtır). Köprülerin boşluğun bir kısmını aşmaya devam edebilmesi için bununla birlikte {{ui:supportRib.gap}} değerini de artırın.
5. {{ui:supportRib.apply}} nervürü ekler. {{ui:supportRib.bundle}} açıkken (başlangıçta açıktır) nervür ve parça paketlenir: birlikte hareket ederler ve dilimleyiciye yan yana iki gövde olarak giderler; baskıda köprülerle birleşirler.

Nervür bir ağ gövdesidir: değiştirmek için silip yeniden oluşturun. Her kullanım bir nervür oluşturur; oluşturmadan önce başka bir yüz seçmek için {{ui:supportRib.repick}} seçeneğine tıklayın, daha fazla nervür için aracı yeniden açın veya nervürü {{ui:editor.tool.array}} ile çoğaltın. Nervür hiçbir yerde parçanın içine girmemeli ve parça tablaya oturuyor olmalıdır; aksi halde pencere nedenini belirtir. Ayarlarınız bir sonraki nervür için bu tarayıcıda saklanır.

{{ui:clearance.title}} ve {{ui:printCheck.title}} nervürü tanır: köprülerinin parçanın içine girmesi ile nervürün ve köprülerinin ince olup boşluk boyunca bir katman yüksekliğinde uzanması kasıtlıdır ve sorun olarak bildirilmez. layerling 1.148.0 ile oluşturulmuş bir nervür henüz bu işareti taşımaz; yeniden oluşturursanız kontroller onu hariç tutar.

## Duvar kalınlığı, boşluk payı ve pahlar

- Duvarlar en az iki ekstrüzyon çizgisi genişliğinde olmalıdır; yani 0,4 mm nozul ile 0,8 mm. Sağlam parçalar için 1,2 ile 2 mm gerekir.
- İki parçanın birbirinin içine geçtiği yerlerde boşluk payına (toleransa) ihtiyacınız vardır: yazıcıya bağlı olarak genellikle 0,2 ile 0,4 mm. Büyük parçayı basmadan önce küçük bir test çifti basın.
- Çoğu kullanıcı tablaya oturan alt kenara hafif bir pah kırar. Bu, ilk katmanın dışa taşmasını ("fil ayağı" etkisini) önler.

## Yazıcınızın boşluk payı: geçme testi

Her yazıcı delikleri çizilenden biraz daha küçük, pimleri ise biraz daha kalın basar; üstelik her biri farklı miktarda. Bu yüzden basılan iki parçanın ihtiyaç duyacağı boşluk payı başlangıçta bir tahmindir. Bunun yerine bir kez ölçüm yapın. Ayarlarda {{ui:workspace.workplane}} altında {{ui:workspace.fitTestMake}}, tablaya bir geçme testi yerleştirir: üzerinde 5 mm'lik bir pim için yedi deliği bulunan 60 × 20 × 4 mm'lik bir plaka (her delik 5 mm artı 0,05, 0,10, 0,15, 0,20, 0,25, 0,30 veya 0,40 mm'nin iki katı olarak çizilmiştir, yanında kabartmalı değeri yazar) ve plakanın yanında duran, üstü hafif pahlı 5 mm'lik pimin kendisi. Sıradan şekillerden oluştuğu için tabladaki diğer parçalarla birlikte desteksiz olarak basılır.

![{{ui:fitTest.name}}](shot:tool-fit-test)

Tablası ileri geri hareket eden bir yazıcıda uzun ve ince pim, etek (brim) olsa bile sallanıp yerinden çıkabilir veya dibi dalgalı basılabilir. Geçme testini oluşturmadan önce {{ui:workspace.fitTestBase}} seçeneğini işaretleyin: pim böylece tablaya tutunan 10 mm'lik küçük bir plaka üzerinde durur. Plakanın yuvasına değmez, tabanındaki küçük bir çıkıntı üzerinde durur; basıldıktan sonra pimi ileri geri bükün, kolayca kopup ayrılır.

Olduğu gibi basın, ardından pimi pahlı ucu önde olacak şekilde en dar delikten başlayarak deliklere itin. **Pimin içinde hâlâ dönebildiği en sıkı delik** yazıcınızın boşluk payını verir. Bu sayıyı {{ui:workspace.printerPlay}} altına yazın veya alanın altındaki değerler arasından tıklayın. Boşluk payı kenar başına milimetre cinsindendir ve tarayıcı bunu her tasarım için saklar; boş bir alan ölçüm yapılmadığı anlamına gelir.
Birden fazla yazıcınız varsa önce {{ui:workspace.printer}} altından baskı alacağınız yazıcıyı seçin: her yazıcı kendi boşluk payını saklar ve yeni kullanımlar tasarımın ayarlı olduğu yazıcının boşluk payıyla başlar. Kayıtlı değeri olmayan bir yazıcı, hiçbir yazıcı seçili değilken ayarlanan boşluk payını kullanır.

Bundan sonra yeni kullanımlar yerleşik değer yerine bu boşluk payıyla başlar: {{ui:editor.tool.lid}} aracındaki {{ui:lid.gap}} ve {{ui:lid.hingePinPlay}}, yeni bir {{ui:shape.dovetail}}, {{ui:shape.profileBar}}, {{ui:shape.snapFit}}, {{ui:shape.bearing}}, {{ui:shape.egg}}, {{ui:shape.foldingHandle}}, {{ui:shape.frenchCleat}}, {{ui:shape.drawerCabinet}} ve {{ui:shape.energyChain}} parçasının ve bir U kanalının {{ui:prop.uChannelLid}} kapağının boşluğu, yeni bir somunun veya dişli deliğin {{ui:prop.clearance}} değeri — tüm çap boyunca gereken pay olduğu için boşluk payının iki katı — ve {{ui:editor.tool.clearance}} aracındaki {{ui:clearance.threshold}}. Aynı durum {{ui:editor.tool.split}} içindeki tüm bağlayıcıların {{ui:split.connectorClearance}} değeri için de geçerlidir. {{ui:editor.tool.jigsaw}} aracındaki {{ui:jigsaw.play}} de bu değerden başlar. Aynısı {{ui:adapter.joinGap}} ({{ui:editor.tool.adapter}}) ve {{ui:lightLetters.clearance}} ({{ui:shape.lightLetters}}) için de geçerlidir. Duvarlar {{ui:shell.direction.outward}} iken {{ui:editor.tool.hollow}} aracındaki {{ui:cutOut.clearance}} de bu değerden başlar. Bir alan bu değeri koruduğu sürece yanındaki "{{ui:printerPlay.fromFitTest}}" ifadesi sayının nereden geldiğini gösterir. Yerinde basılan menteşeler ve {{ui:editor.tool.flexi}} aracının eklemleri 0,4 mm değerini korur: tek parça halinde basıldıklarından boşluklarının katmanlar arasında da açık kalması gerekir ki ayrı basılan bir pim bunu ölçmez. Mıknatıs ({{ui:editor.tool.split}} mıknatısları hariç) veya Gridfinity anahtarı bastırmak için bırakılan yuva ve hazır alınan bir soket veya devre kartı için bırakılan pay da kendi değerlerini korur. Tasarımda zaten var olan gövdeler hiçbir zaman değişmez; açtığınız bir tasarım da değişmez.

## Boyutu kâğıt üzerinde kontrol etme

Bir şeye — bir fana, devre kartına veya vida deliği düzenine — uyması gereken bir parça, 3B baskıya gönderilmeden önce kâğıt üzerinde hızla kontrol edilebilir. Bir sayfa kâğıt saniyeler sürer; test baskısı ise zaman ve filament harcar ve bir ölçü tutmazsa yeniden basılması gerekir.

1. Parçayı seçin, {{ui:editor.export}} öğesine tıklayın ve **2D** biçimini, ardından PDF'yi seçin.
2. {{ui:export.drawing.paper}} altında yazıcınızdaki kâğıdı seçin: A4, A3, US Letter veya US Tabloid. Daha büyük bir çizim bu kâğıdın birkaç sayfasına bölünür.
3. %100 ölçeğinde veya "gerçek boyut" seçeneğiyle yazdırın, asla "sayfaya sığdır" kullanmayın.
4. Kâğıt üzerindeki bir ana ölçüyü cetvelle ölçün. Yanındaki sayıyla eşleşiyorsa çıktı gerçek boyutundadır: gerçek parçayı üzerine koyup kontrol edebilirsiniz.

Kâğıdın gösteremeyeceği şey yazıcınızın sapmasıdır: plastik biraz çekme yapar ve delikler daha dar çıkar. Yukarıdaki geçme testi bunu ortaya koyar. Çizim hakkında daha fazla bilgi [Dosyalar, kaydetme ve paylaşma](chapter:files-and-saving) bölümünde yer alır.

## Baskıyı kontrol etme

{{ui:editor.group.print}} içinde {{ui:editor.tool.clearance}} aracının yanındaki {{ui:editor.tool.printCheck}}, seçili nesnelere (veya hiçbir şey seçili değilse tüm görünür nesnelere) bakar ve baskı sırasında nelerin ters gidebileceğini tek bir pencerede gösterir. Beş satırının her biri bir sorun bulunmadığında yeşil, sorun bulunduğunda ise sorunun ne olduğunu ve nerede olduğunu belirterek turuncu yanar:

- **{{ui:printCheck.thin.title}}**: İki nozul çizgisinden daha ince yerler — 0,4 mm nozul ile 0,8 mm. Dilimleyici böyle bir duvarı atlar ya da zayıf tek bir çizgi olarak basar. Pencerenin üst kısmındaki {{ui:printCheck.nozzle}} altında nozulunuzu seçin (tek tıklamayla 0,2 ile 0,8 arası, diğerleri için alana yazın). İnce yerler gövdeler üzerinde hafif bir ızgara deseniyle kırmızıya boyanır ve satır en ince yeri ile ne kadar yüzeyin çok ince olduğunu belirtir. 1 mm²'den küçük yerler ve kama kenarı gibi keskin kenarlar hariç tutulur.
- **{{ui:printCheck.floating.title}}**: Ne tablaya ne de başka bir parçaya (0,05 mm içinde) temas eden bir gövde veya gövdenin ayrı bir parçası. Havada basılmaya çalışılır. Tablaya oturan bir parçanın üzerinde duran parça sorun oluşturmaz. Tamamen çalışma düzleminin altında kalan bir parça da burada listelenir: Hiçbir kısmı basılmaz.
- **{{ui:printCheck.contact.title}}**: Tablada duran ancak ilk katmanı yüksekliğine göre çok küçük olan bir parça (örneğin bir küre veya ucu üzerinde duran bir koni). Baskı sırasında yerinden kopabilir. Kontrol, tablanın 0,1 mm üzerinden ölçülen temas alanı her milimetre yükseklik için 0,5 mm²'nin altına düştüğünde uyarır: bir küre her zaman bunun altındadır, 10 mm'lik bir küpün değeri ise 10'dur.
- **{{ui:printCheck.overhang.title}}**: Orada ayarlanan açıyla **Sarkmaları göster** ile aynı değerler.
- **{{ui:printCheck.openMesh.title}}**: Açık kenarları veya üç ya da daha fazla yüzün paylaştığı kenarları olan içe aktarılmış bir ağ. Dilimleyici böyle bir ağın içinin neresi olduğunu tahmin etmek zorunda kalır.
  Açıklıklar küçükse veya küçük düz boşluklarsa {{ui:printCheck.openMesh.closeHoles}} bunları tek bir geri alma adımında kapatır ve ağın kapandığını doğrular; büyük açıklıklar açık kalır.

![Sağ duvarı yalnızca 0,6 mm kalınlığında olan bir tepsi: Baskı kontrolü burayı kırmızıya boyar ve pencerede adını belirtir.](shot:print-check)

Bir satırdaki {{ui:printCheck.show}} kamerayı oraya götürür; havada kalan parçaları, çok küçük alana oturanları ve açık ağları seçer; sarkmalar içinse **Sarkmaları göster** seçeneğini açar. Bir bulgu görünürken düğmesinde {{ui:printCheck.hide}} yazar ve tıklayınca onu yeniden gizler; böylece tek bir bulguya bakabilirsiniz. İnce duvarlar baştan itibaren görünür. Pencere kapandığında **Sarkmaları göster** önceden nasılsa yine öyle açık ya da kapalı olur (bu arada elle değiştirirseniz öyle kalır). Üst üste binen gövdeler, dilimleyicinin birleştirdiği gibi birleşik olarak kontrol edilir. Pencere açıkken tasarımı değiştirirseniz {{ui:printCheck.stale}} görünür; buna veya {{ui:printCheck.checkAgain}} düğmesine tıklayın. [[Esc]] pencereyi kapatır. Tasarımda hiçbir şey değişmez. Bir yapay zekâ aynı kontrolü `layerling_check_print` ile çalıştırır. Pencere yalnızca kontrol eder, hiçbir şey yazdırmaz veya kaydetmez: yazdırmak için tasarımı {{ui:editor.group.file}} içindeki {{ui:editor.export}} ile dilimleyiciniz için dışa aktarın. Penceredeki {{ui:printCheck.openExport}} kontrolü kapatır ve dışa aktarmayı açar.

### Baskı analizi ve katman görünümü

{{ui:editor.tool.printCheck}} aracının yanındaki {{ui:editor.tool.layerCheck}} bir adım daha ileri gider: seçili nesneleri (veya tüm görünür nesneleri) yazıcınızın sereceği katmanlara böler ve her katmanı bir alttakiyle tek seferde karşılaştırır. Bir sorunu bulmak için katmanlar arasında tek tek gezinmeniz gerekmez: pencere **bulguları** aşağıdan yukarıya doğru, önce sorunlar (kırmızı), ardından ipuçları (sarı) olacak şekilde listeler. Her satır nerede ve ne kadar ciddi olduğunu — örneğin "Katman 83–97 (16,6–19,4 mm): Sarkma 62°, 1,4 cm²" — ve neyin yardımcı olacağını söyler. Aynı yerde aynı soruna sahip ardışık katmanlar tek bir bulgu oluşturur.

![Bir kürenin baskı analizi.](shot:layer-view)

Katmanlara bakmadan önce bütünü kontrol eder: baskı tablasının içine giren bir parça ({{ui:finding.kind.inBed}}; çalışma düzleminin altındaki katmanlar sayılmaz), üzerinde havada duran bir parça, kapalı olmayan bir ağ, ayarlarda seçilen yazıcıdan daha büyük bir parça. Ardından katman katman şunlara bakar: {{ui:finding.kind.unsupported}} (altında hiçbir şey olmadan başlayan bir yer, örneğin T harfinin kolları), {{ui:finding.kind.overhang}} (düşeyden 45° itibarıyla ipucu, 60° itibarıyla sorun), {{ui:finding.kind.bridge}} (10 mm açıklıktan itibaren ipucu), {{ui:finding.kind.thinWall}} (iki nozul çizgisinin altı), {{ui:finding.kind.smallIsland}} (2 mm²'nin altında olup 2 mm veya daha fazla devam eden ayrı bir alan) ve {{ui:finding.kind.adhesion}}. Üstten {{ui:layerCheck.layerHeight}} ve {{ui:layerCheck.nozzle}} değerlerini seçin; sınır değerler {{ui:layerCheck.advanced}} altındadır. Uç noktası veya son katman gibi 0,05 mm²'nin altındaki yerler değerlendirilmez. Kontrol arka planda bir ilerleme çubuğuyla çalışır; {{ui:layerCheck.stop}} işlemi hemen durdurur.

Bir bulguya tıklayın: **katman görünümü** ilgili ilk katmanda açılır, kamera o yere gider, ilgili bölge katman üzerinde kırmızı veya sarıya boyanır ve alttaki katmanlar görünür kalır. Kaydırıcı, yükseklik boyunca kesit profilinin yanında dikey olarak durur; yanındaki işaretler bulguların nerede olduğunu gösterir, birine tıklamak doğrudan oraya atlar. Kaydırıcı üzerinde [[↑]], [[↓]], [[←]] ve [[→]] bir katman, [[Page Up]] ve [[Page Down]] on katman ilerler, [[Home]] ve [[End]] uçlara gider, [[Boşluk]] oynatır, [[N]] sonraki bulguya ve [[Shift+N]] bir öncekine gider. {{ui:layerCheck.view.mode}} seçeneği {{ui:layerCheck.view.mode.upTo}}, {{ui:layerCheck.view.mode.only}} veya {{ui:layerCheck.view.mode.range}} gösterir; henüz gelmemiş katmanlar silik bir gölge olarak görünebilir. Bulgu için layerling'in bir aracı varsa bir düğme onu açar: {{ui:finding.action.dropToPlate}}, {{ui:finding.action.layFlat}} veya {{ui:finding.action.supportRib}}. Bir değişiklikten sonra liste, siz {{ui:layerCheck.checkAgain}} düğmesine tıklayana kadar güncelliğini yitirmiş olarak işaretlenir. Pencereyi kapatmak kamerayı önceki konumuna döndürür. Bu bir dilimleyici önizlemesi değildir: destekler, dolgu ve baskı süresi dilimleyicinizden gelir.

## Hazır olduğunuzda

{{ui:editor.export}} öğesini ve ardından **STL** veya **3MF** biçimini seçin. STL en basit biçimdir. 3MF tek tek gövdelerin adlarını ve renklerini korur, bu nedenle çok renkli baskı yaparken kullanışlıdır. Dışa aktarma penceresi ayrıca parçanın duvarlar ve dolguyla kaç gram ve kaç metre filament harcayacağını tahmin eder (ve altta tam dolu ağırlığını gösterir). Ayrıntılar [Dosyalar, kaydetme ve paylaşma](chapter:files-and-saving) bölümündedir.
