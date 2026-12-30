---
title: "Çizimler: Dış hattan gövdeye"
summary: Düz bir dış hat çizin, köşelerini yuvarlatın veya pah kırın ve çekerek ya da döndürerek bir gövdeye dönüştürün.
---

Her şey temel şekillerden bir araya getirilemez. Braket, diş profili veya vazo gibi kendine özgü bir konturu olan parçalar için önce **dış hattı** çizer, ardından bundan bir gövde oluşturursunuz. Çizim modu bunun içindir.

## Çizime başlama

Üst kısımda {{ui:editor.modeGeometry}} modundan {{ui:editor.modeSketch}} moduna geçin. Şeridin {{ui:sketch.group.create}} grubunda, dış hattın neye dönüşeceğini belirleyen üç düğme yan yana durur:

- **{{ui:sketch.extrude}}:** Dış hat, bir kurabiye kalıbı gibi yukarı doğru çekilir.
- **{{ui:sketch.revolve}}:** Dış hat, bir torna tezgahındaki gibi bir eksen etrafında döndürülür. Bu sayede vazolar, bardaklar, koniler ve yuvarlak her şey elde edilir.
- **{{ui:sketch.sweep}}:** Dış hat bir yol boyunca sürüklenir: köşeden dönen bir kablo kanalı, bir boru hattı, bir şeklin etrafındaki halka. Aşağıdaki Bir yol boyunca süpürme bölümüne bakın.

Düzenleyici bunun ardından ızgaralı bir sayfa gösterir. Burası sizin çizim yüzeyinizdir.

Çizim, çalışma düzlemi üzerinde yer alır. Örneğin daha yukarıdan başlaması gereken bir dış hat için bir gövdenin yüzeyi üzerine çizim yapmak üzere, önce [[W]] ile çalışma düzlemini o yüzeye yerleştirin (bkz. [Görünüm ve çalışma düzlemi](chapter:view-and-workplane)), ardından çizimi başlatın.

## Çizim

Çizim modundaki şerit bölümlere ayrılmıştır. Aşağıda her aracın kendine ait bir kartı vardır: ne yaptığınız (her satırda bir adım) ve ok işaretinden sonra ardından ne olduğu gösterilir. Kartın sağındaki tuş aracı seçer.

### Çizim araçları

::: icon=line {{ui:sketch.line}} | [[1]]
= Noktadan noktaya düz çizgiler çizer.
Noktalara birbiri ardına tıklayın.
Yeni çizgiyi yatay ve dikey dahil 15° adımlarla hizalamak için [[Shift]] tuşunu basılı tutun.
[[X]] veya [[Y]] tuşuna dokunmak bunun yerine çizgiyi siz tıklayana kadar tam yatay veya dikey tutar; kesik bir çizgi ve üstte bir not bunu gösterir, aynı tuş yeniden bırakır.
Çizerken fare tekerleği yakınlaştırır. Bunun yerine çizgiyi biraz uzatmak veya kısaltmak için çevirirken [[Z]] tuşunu basılı tutun: çentik başına 0,01 mm, [[Shift]] ile birlikte 0,1 mm.
=> Yeni çizginin uzunluğu ve açısı işaretçinin yanında görünür.
Uzunluğun kaç olacağını yazmak için bkz. [Sayılarla çizgiler](#lines-by-numbers).
> Tıkladığınız bir nokta, yakındaki bir köşeye veya orta noktaya yakalanmadığı sürece {{ui:inspector.snapGrid}} altında ayarlanan yakalama ızgarasına oturur. [[Shift]] basılı tutulduğunda 15° adımı önceliklidir: uzunluk yine ızgara adımlarıyla ilerler ancak uç nokta ızgara çizgilerinin arasında kalabilir.
:::

::: icon=arc {{ui:sketch.arc}} | [[2]]
= Üç noktadan geçen bir çember yayı çizer.
Yayın iki ucuna tıklayın.
Yayın içinden geçeceği üçüncü bir noktaya tıklayın.
=> Bu üçüncü tıklamaya kadar işaretçiyi bir önizleme takip eder; tıklamadan sonra mesajda yarıçap belirtilir.
=> Mevcut bir noktaya tıklanan uç onunla birleşir; böylece bir yay dış hattı kapatabilir.
[[Esc]] şu ana kadar tıklanan noktaları iptal eder; ikinci bir [[Esc]] {{ui:sketch.select}} aracına geri döner.
> Çizildikten sonra yay, noktalardan ve eğrilerden oluşan sıradan bir geometridir: diğer herhangi bir çizgi gibi taşıyabilir, kesebilir veya silebilirsiniz.
:::

::: icon=bezier {{ui:sketch.bezier}} | [[3]]
= Her noktada sürüklenen tutamaçlarla Bézier eğrileri çizer.
Bir noktaya tıklayın ve Illustrator veya Inkscape'teki kalem aracında olduğu gibi çizginin devam etmesi gereken yöne doğru sürükleyin.
=> Ne kadar uzağa sürükerseniz o kadar çok bükülür.
=> Siz sürüklerken yeni noktaya giden bölüm de bükülür; böylece ne elde edeceğinizi görürsünüz.
=> Bıraktıktan sonra işaretçiye uzanan kesikli çizgi de bükülür: bir tıklamanın çizeceği bir sonraki bölümü gösterir.
> Tinkercad'den geliyorsanız ve yalnızca noktalara tıklamak istiyorsanız {{ui:sketch.smooth}} aracını kullanın.
> İlk bölüm, yalnızca ilk noktada da sürüklerseniz başlangıcından itibaren bükülür. Yalnızca tıklarsanız çizgi o noktadan düz çıkar; sonradan bükmek için noktayı {{ui:sketch.select}} ile seçin ve tutamacını sürükleyin.
> Yalnızca tıkladığınız bir nokta hiçbir şeyi çekmez: Tinkercad'de olduğu gibi iki tıklanmış nokta arasında çizgi düz kalır. Tutamaçları yine de gösterilir, böylece sonradan bükebilirsiniz.
> Çizim grubunda {{ui:sketch.bezierSplit}} ([[8]]) açıkken sürükleyerek yerleştirilen yeni Bézier noktaları doğrudan ayrık tutamaçlarla oluşur: sürüklerken her iki tutamaç yine simetrik uzar, ardından her taraf ayrı ayrı ayarlanır ve layerling bu anahtarı hatırlar.
:::

::: icon=smooth {{ui:sketch.smooth}} | [[4]]
= Tıkladığınız noktalardan geçen akıcı bir eğri çizer.
Noktalara birbiri ardına tıklayın.
=> Tıkladığınız noktalardan akıcı bir yol geçirir.
> Açık bir çizginin iki ucunda eğri doğrudan bir sonraki noktaya yönelir, bu nedenle ilk ve son bölüm diğerlerinden daha az bükülür. Birini daha fazla bükmek için uç noktasını {{ui:sketch.select}} ile seçip tutamacını sürükleyin. Kapalı bir dış hatta her nokta aynı şekilde bükülür.
:::

::: Çizgiyi kapatma veya sonlandırma
Dış hattı kapatmak için sonunda ilk noktaya tekrar tıklayın.
Dış hattı kapatmadan çizgi zincirini sonlandırmak için işaretçiyi hareket ettirmeden sağ tıklayın veya son noktaya çift tıklayın.
[[Esc]] de zinciri sonlandırır ve araç bir sonraki çizgi için etkin kalır; ikinci bir [[Esc]] {{ui:sketch.select}} aracına geri döner.
Bir zincirin ortasında {{ui:sketch.line}}, {{ui:sketch.bezier}} veya {{ui:sketch.smooth}} aracına geçerseniz çizgi son noktasından devam eder.
=> Gövde yalnızca **kapalı** bir dış hattan oluşur.
:::

::: icon=freehand {{ui:sketch.freehand}} | [[5]]
= Düzenlenebilir nokta ve eğrilere dönüşen serbest el çizimleri yapar.
Kalem, parmak veya fare ile kâğıt üzerinde olduğu gibi çizin.
=> Kaldırdığınızda çizgi sıradan noktalara dönüşür: keskin döndüğü yerlerde köşe, aralarında yumuşak noktalar oluşur ve yalnızca şeklin gerektirdiği kadar nokta konur; böylece her biri sonradan sürüklenebilir.
İnce ayrıntılar için yakınlaştırın: ne kadar yakından bakarsanız çizgi elinizi o kadar yakından takip eder.
=> Başladığı yerde biten bir çizgi, gövdeye dönüşebilecek kapalı bir dış hat oluşturur; açık kalan bir çizgi ise {{ui:sketch.stroke}} için veya boyunca süpürme yapılacak bir yol olarak çizgi halinde kalır.
Bir resmi elle kopyalamak için çizgilerin veya bir şablon resminin üzerinde başlayın.
O çizgiyi sürdürmek için açık bir uçtan başlayın veya açık bir uçta bitirin; böylece bir şekil birkaç hamlede çizilebilir.
> Serbest çizim, elinizi takip edebilmek için yakalama ızgarasına uymaz. Sonradan sürüklediğiniz bir nokta ise {{ui:inspector.snapGrid}} kapatılmadığı sürece ızgaraya yakalanır.
:::

> Hiçbir çizgi çizilmiyorken [[1]] ile [[5]] arası bir çizim aracını seçer ve [[6]] ile [[8]] arası {{ui:sketch.construction}}, {{ui:sketch.fromMiddle}} ve {{ui:sketch.bezierSplit}} seçeneklerini açıp kapatır; bir çizgi çizilirken ise rakamlar çizginin uzunluğunu yazar (aşağıya bakın). {{ui:sketch.select}} etkinleştirilip çizgiler veya noktalar seçiliyken [[1]] ile [[3]] arası bunun yerine seçimi değiştirir: [[1]] çizgileri düzleştirir ve noktaları köşe yapar, [[2]] çizgileri eğriye çevirir ve [[3]] noktaları yumuşatır. [[8]], seçili yumuşak noktaların tutamaklarını ayırır. Hiçbir şey seçili değilken eskisi gibi aracı seçerler.

> Bir çizgi, eğri veya yay çizilirken ok tuşları sonraki noktayı bir ızgara adımı kaydırır ([[Shift]] daha büyük adım, [[Alt]] ince adım) ve önizleme çizgisi ile uzunluk ve açıyı her zamanki gibi gösterir; [[Enter]] noktayı oraya yerleştirir, fareyi yeniden hareket ettirdiğinizde kontrol işaretçiye döner.

### Şekiller

::: {{ui:sketch.addShape}}
= Dikdörtgen, daire, çokgen veya yıldız gibi hazır bir şekil yerleştirir.
Hazır bir dış hat seçin: {{ui:sketch.rectangle}}, {{ui:sketch.circle}}, {{ui:sketch.ellipse}}, {{ui:sketch.halfCircle}}, {{ui:sketch.pieSlice}}, {{ui:sketch.boltCircle}} (delikli bir disk), {{ui:sketch.triangle}}, {{ui:sketch.hexagon}}, {{ui:sketch.polygon}} veya {{ui:sketch.star}}.
İşaretçiyle taşımak için tıklayın ve yerleştirmek istediğiniz yere tıklayın ({{ui:workspace.cruise}} kapalıysa çizimin başlangıç noktasına yerleşir; [[Esc]] iptal eder) ya da menüden istediğiniz yere sürükleyin. Yeni şekil hemen seçili kalır.
Menünün alt kısmındaki {{ui:sketch.polygonSides}} çokgenin kenar sayısını ve yıldızın köşe sayısını, {{ui:sketch.starInner}} ise yıldızın girintilerinin merkeze doğru ne kadar derinleşeceğini (dış yarıçapın yüzde 10 ila 90'ı) belirler.
=> Her ikisi de ekleyeceğiniz bir sonraki şekle uygulanır.
=> Her çizim şekli gibi bunlar da sonradan sıradan köşe noktalarıdır; dolayısıyla bunları tek tek taşıyabilir, yuvarlayabilir veya pah kırabilirsiniz.
> Dikdörtgen, ayarlarda {{ui:workspace.shapeDefaults}} altında kutu için belirlenen genişlik ve derinlikle başlar; daire ve elips ise oradaki silindir genişliğiyle başlar. Kendi varsayılanınız yoksa ve diğer şekiller için 20 mm genişlikle başlarlar.
:::

::: {{ui:sketch.importSvg}}
= Bir SVG dosyasını gerçek boyutunda çizgi ve eğriler olarak taslağa aktarır.
{{ui:sketch.group.draw}} grubundan bir SVG dosyasını doğrudan çizgiler ve Bézier eğrileri olarak çizime aktarın; hem kapalı konturlar hem de açık çizgiler dosyadaki boyutuyla gelir. Dosya sayfa boyutunu milimetre, santimetre, inç veya punto olarak belirtiyorsa (`width="14.9906mm"`), CorelDRAW, Illustrator veya Inkscape dışa aktarımlarının yaptığı gibi, dosyanın kendi koordinat ızgarası ne kadar ince olursa olsun tam bu boyutu alırsınız; böyle bir boyutu olmayan dosya bir birim bir milimetre olarak okunur.
Tüm aktarılan çizgileri tek adımda yardımcı çizgi olarak almak ve süpürme yolu olarak kullanmak için {{ui:sketch.importSvgConstruction}} seçeneğini kullanın.
=> Aktarılan çizgiler seçili kalır, böylece hemen taşıyabilir, ölçekleyebilir veya yerleştirebilirsiniz; [[Ctrl]]+[[Z]] tüm aktarımı tek adımda geri alır.
:::

::: Üst üste binen dış hatlar
İki kapalı dış hattı birbiri üzerine itin.
=> Bunlar 3B düzenleyicide birleşen iki gövde olarak kalır; çakışan kısım bir delik değildir.
=> Taşımak çizgileri kesiştikleri yerden birleştirmez, bu yüzden şekilleri tekrar birbirinden ayırabilirsiniz.
Bunun yerine diğer çizgilerin üzerinden bir çizgi çizerseniz layerling her kesişim yerine bir nokta koyar.
> Delik yalnızca bir dış hat tamamen başka bir dış hattın içinde yer aldığında oluşur.
:::

### Seçme ve değiştirme

::: icon=select {{ui:sketch.select}}
= Noktaları, çizgileri ve şekilleri seçer, taşır, boyutlandırır ve döndürür.
Bir noktaya veya çizgiye tıklayıp sürükleyerek taşıyın.
Dış hattın tamamını seçmek için kapalı bir dış hattın içine tıklayın; bir deliğin içine tıklamak deliği seçer.
=> Doğrudan sürükleyebilir veya yeniden boyutlandırabilirsiniz.
Bir noktayı, çizgiyi veya kapalı bir dış hattı seçime eklemek ya da tekrar çıkarmak için [[Shift]] tuşunu basılı tutup tıklayın; böylece birkaçını birlikte taşıyabilirsiniz.
İçindeki her şeyi seçmek için boş bir alan üzerinde bir kutu sürükleyin; sürüklerken [[Shift]] tuşunu basılı tutarak seçime ekleyin.
Bir çizgiyi iki ucundan taşımak veya bir seçimin parçasıysa seçimin tamamını taşımak için çizgiyi sürükleyin.
Ok tuşları seçimi bir ızgara adımı, [[Shift]] ile birlikte ise daha büyük bir adım taşır.
Taşımayı tek bir eksende tutmak için sürüklerken [[Shift]] tuşunu basılı tutun.
Sürüklerken [[X]] veya [[Y]] tuşuna dokunarak hareketi bırakana kadar o eksende tutun; aynı tuş yeniden serbest bırakır.
Sürüklerken fare tekerleğini çevirerek sürüklediğinizi sürükleme yönünde bir adım daha ilerletin; tekerleğin eklediği, bırakana kadar kalır.
:::

::: Seçimin etrafındaki çerçeve
Genişliği ve yüksekliği birlikte değiştirmek için bir köşe tutamacını sürükleyin; oranları korumak için [[Shift]], merkeze göre ölçeklemek için [[Alt]] tuşunu basılı tutun ([[Shift]] ile birlikte kullanılabilir).
Yalnızca tek bir yönü değiştirmek için bir kenar tutamacını sürükleyin ([[Alt]] ile merkeze göre simetrik).
Yeni bir boyut yazmak için genişlik veya yükseklik kutucuğuna tıklayın; toplam ("60+12,5") veya yüzde ("150%") olarak da yazabilirsiniz.
Seçimin tamamını kendi merkezi etrafında döndürmek için köşelerin ötesindeki kıvrımlı okları sürükleyin.
=> İşaretçinin üzerindeki sayı açıyı gösterir; [[Shift]] basılı tutulduğunda 15° adımlarla döner.
=> Döndürürken bir halka görünür: işaretçi halkanın içindeyken dönüş 22,5° adımlara oturur, dışındayken ızgaradan bağımsız olarak tam derecelerle ilerler.
[[R]] tuşu her basışta kapalı bir dış hattın tamamını 45° döndürür.
Bir tutamağı tutarken fare tekerleğini çevirerek seçimi bir adım büyütün veya küçültün ya da bir adım daha döndürün. Döndürürken bir tık 0,1°, [[Ctrl]] ile 0,01° eder; böylece derecenin kesirleri de ayarlanabilir.
:::

::: Çizimin üstündeki çubuk
{{ui:sketch.keepProportions}} [[Shift]] olmadan da oranları korur: köşeler ve kenarlar her iki yönde eşit olarak esner ve yazılan bir genişlik veya yükseklik diğerini de değiştirir.
=> layerling bu anahtarın durumunu hatırlar.
X ve Y alanları, seçimin merkezinin çizimin başlangıç noktasından çalışma alanının birimi cinsinden nerede bulunduğunu gösterir. Örneğin bir deliği tam olarak merkezden 12 mm uzağa taşımak için bir değer yazın. Y, 3B düzenleyicide olduğu gibi yukarı doğru sayar.
İki veya daha fazla dış hat seçildiğinde çubuk bunları hepsini kapsayan çerçeveye göre hizalar: sola, ortaya veya sağa ve üste, ortaya veya alta.
=> Her dış hat bir bütün olarak hareket eder ve şeklini korur; iki yönde de ortalandığında iki daire bir halkaya dönüşür.
:::

::: Dış hattı kilitleme | [[Ctrl]]+[[L]]
Seçili dış hattı, 3B düzenleyicideki kilitli bir gövde gibi kilitlemek için çubuktaki {{ui:sketch.lockOutline}} düğmesine tıklayın.
=> Artık taşınamaz, yeniden boyutlandırılamaz, döndürülemez veya değiştirilemez. Çizgileri soluklaşır, noktaları gri olur ve çerçevenin tutamaçları grileşerek artık tepki vermez.
=> Yine de köşelerinden yeni çizgiler başlatılabilir.
=> Dış hatlar hizalanırken kilitli olan yerinde kalır ve diğerleri ona göre hizalanır.
Kilidini açmak için seçiliyken köşesindeki asma kilide tıklayın veya {{ui:sketch.unlockOutline}} düğmesine tıklayın.
:::

::: icon=refine {{ui:sketch.refine}}
= Çizgiye nokta ekler veya şekli açık bırakmadan noktaları kaldırır.
Bir nokta eklemek için bir bölüme tıklayın.
=> Araç seçili kalır; böylece art arda birkaç nokta ekleyebilirsiniz.
{{ui:sketch.select}} ile bir çizgiye çift tıklamak da oraya bir nokta ekler.
Kaldırmak için bir noktaya tıklayın.
=> layerling iki komşusunu birleştirir, böylece dış hat kapalı kalır.
=> Bir çizginin bir daireyi kestiği yer gibi bir kesişimde, düz devam eden kenarlar birleştirilir: yay yayla, çizgi çizgiyle birleşir ve daire yuvarlak kalır.
:::

::: icon=erase {{ui:sketch.erase}}
= Tıkladığınız veya üzerinden geçtiğiniz nokta, çizgi veya yay parçalarını siler.
Kaldırmak için bir noktaya veya çizgiye tıklayın.
İçindeki her şeyi silmek için birkaçının üzerine bir pencere sürükleyin.
Bir şey seçiliyken bu düğme seçimi siler.
Örneğin yuvarlatılmış bir köşe elde etmek üzere bir dairenin yalnızca bir parçasından kurtulmak için iki nokta arasındaki o yay parçasına tam olarak tıklayın.
=> Geri kalanı kalır.
:::

::: Boşluğu kapatma
Örneğin bir altıgenin bir kenarını sildikten sonra açık bir ucu diğerinin üzerine sürükleyin.
=> Oraya yakalanır ve ikisi tek bir nokta olur, böylece dış hat tekrar kapanır.
:::

::: icon=image {{ui:sketch.addImage}}
= Üzerinden çizmek için taslağın altına bir şablon görsel yerleştirir.
Üzerinden çizim yapmak için çizimin altına bir şablon resmi yerleştirin, bkz. [Şablon olarak bir resim](#a-picture-as-template).
:::

### Pano ve geçmiş

::: Kopyala, yapıştır, çoğalt, sil
{{ui:editor.tool.copy}}, {{ui:editor.tool.paste}}, {{ui:editor.tool.duplicate}} ve {{ui:editor.tool.delete}}, 3B düzenleyicide olduğu gibi seçili noktalar, çizgiler ve resimler üzerinde çalışır; [[Ctrl]]+[[X]] keser.
=> Yapıştırılan ve çoğaltılan geometri, orijinalinin yanına en az 10 mm boşlukla, yakalama ızgarasının tam adımlarıyla, mevcut hiçbir çizgiye dokunmayan boş bir yere konur; böylece orada zaten bulunanlarla asla birleşmez.
=> Seçili kalır, böylece doğrudan yerine sürükleyebilirsiniz.
=> Bir kopyayı istediğiniz yere koymak için birden çok parça (veya bir şablon resmi) seçin, [[Alt]] (Mac’te [[Option]]) tuşunu basılı tutun ve çizgilerinden birini, çerçevelerinin içini ya da resmi sürükleyin. Tek başına seçili bir çizgi ise bu sürüklemeyle bükülür.
=> Ardından [[Ctrl]]+[[D]] tuşlarına basarsanız sonraki kopya, 3D düzenleyicide olduğu gibi aynı yönde aynı mesafe kadar ilerler: bir sürükleme ve birkaç basış bütün bir sıra oluşturur. Çoğalttıktan sonra taşıdığınız bir kopya için de aynısı geçerlidir. Bu kopyalar başka çizgilere dokunabilir veya onları kesebilir. Başka bir şey seçtiğinizde ya da kopyayı döndürdüğünüzde veya boyutunu değiştirdiğinizde, sonraki kopya yeniden boş bir yere konur.
{{ui:sketch.undo}} ve {{ui:sketch.redo}} bir adım geri alır ve tekrar ileri gider.
:::

### Notlar

::: {{ui:editor.tool.note}} | [[N]]
{{ui:sketch.viewControls}} altındaki {{ui:editor.tool.note}} düğmesine tıklayın, ardından notun gitmesi gereken yere tıklayın: herhangi bir yere, bir çizginin üzerine de olabilir.
Taşımak için iğneyi sürükleyin; iğneye tıklamak kartı katlayarak kapatır.
=> Bir çizimin notları gövdesine aittir: 3B görünümde ekstrüzyon veya süpürme ile oluşturulmuş bir gövdenin üstünde ve döndürme ile oluşturulmuş bir gövdenin çizilen profilinde yer alırlar ve onunla birlikte hareket ederler.
=> Çizimi tekrar açtığınızda 3B ortamında eklenenler dahil gövdenin tüm notları gösterilir.
{{ui:sketch.undo}} bir çizgi gibi notu da geri alır ve {{ui:sketch.cancel}} notlarda yapılan değişiklikleri iptal eder.
> Ayrıntılı bilgi için [Ölçüm ve notlar](chapter:measuring-and-notes) bölümüne bakın.
:::

### Görünüm ve ölçüler

::: Görünümü kaydırma
3B düzenleyicide olduğu gibi orta fare düğmesiyle ya da [[Shift]] veya [[Ctrl]] ile birlikte sağ fare düğmesini kullanarak kaydırın. [[Ctrl]] tuşunu basılı tutarak sol düğmeyle sürüklemek de görünümü kaydırır.
Orta fare düğmesi olmadan, örneğin bir dizüstü bilgisayarın dokunmatik yüzeyinde, {{ui:camera.controls}} içindeki {{ui:camera.showScrollbars}} seçeneği çizime 3B düzenleyiciyle aynı iki kaydırma çubuğunu ekler: biri altta, biri sağ kenarda.
Hiçbir şey seçili değilken [[Ctrl]] ve ok tuşları da görünümü kaydırır: her basışta görünümün onda biri, [[Shift]] ile birlikte yarısı kadar; çizim okların gösterdiği yöne hareket eder.
3B düzenleyicide olduğu gibi [[Home]] yeniden tüm çalışma düzlemini gösterir, [[F]] seçime yakınlaştırır (hiçbir şey seçili değilse [[Home]] ile aynı şeyi yapar) ve [[+]] ile [[−]] yakınlaştırıp uzaklaştırır.
Hiçbir şey seçili değilken boş bir noktaya çift tıklayarak orayı görünümün ortasına kaydırabilirsiniz.
> Ayarlardaki {{ui:workspace.doubleClickCentersView}} seçeneği çift tıklamayı kapatır.
:::

= {{ui:sketch.showMeasurements}} çizimdeki çizgi uzunluklarını, açıları ve nokta koordinatlarını gizler ve gösterir.

::: Ölçüler
Bir çizgiye veya noktaya tıklayın.
=> Çizim, çizginin uzunluğunu ya da bir nokta için orada buluşan çizgilerin uzunluklarını gösterir.
Eğrileri şekillendirirken bu ölçüler engel oluyorsa soldaki görünüm çubuğundaki {{ui:sketch.showMeasurements}} bunları gizler ve gösterir. İşaretçi bir noktanın üzerinde beklediğinde yanındaki küçük bir etiket noktanın çizimin başlangıç noktasından çalışma alanının birimi cinsinden X ve Y değerlerini gösterir ve sürüklenirken noktayı takip eder; bu düğme bu etiketi de gizler.
Soldaki görünüm çubuğundaki {{ui:camera.tapeTools}} iki nokta arasındaki mesafeyi ölçer; ölçüler gizliyken de çalışmaya devam eder.
:::

![L şeklinde bir dış hat. Sol üstte seçili köşe noktasında iki çizginin uzunlukları milimetre cinsinden ve aralarındaki açı derece cinsinden gösteriliyor.](shot:sketch-outline)

::: Uzunluk yazma
Düz bir çizginin ölçü kutucuğuna tıklayın ve uzunluğu yazın.
[[Enter]] uygular, [[Esc]] iptal eder.
=> Çizgi yönünü korur, başlangıç noktası yerinde kalır ve diğer uçtaki çizgiler onu takip eder. Bir uç nokta seçiliyse o nokta hareket eder.
[[Alt]]+[[Enter]] ise çizgiyi kendi merkezi etrafında her iki yana doğru uzatır.
=> Eğrilerde bu kutucuk yalnızca uzunluğu gösterir.
:::

## Sayılarla çizgiler

{{ui:sketch.line}} veya {{ui:sketch.smooth}} ile ilk noktayı belirledikten sonra sadece bir sayı yazın: çizginin yanında çalışma alanının birimi cinsinden {{ui:sketch.typedLength}} ve derece cinsinden {{ui:sketch.typedAngle}} olmak üzere iki alan açılır. [[<]] veya [[Tab]] açı alanına geçer; böylece AutoCAD'de olduğu gibi "50<30" yazmak 30° açıyla 50 mm uzunluğunda bir çizgi verir. [[Enter]] noktayı yerleştirir ve hemen bir sonraki çizgiyi yazabilirsiniz; [[Esc]] çizgi zincirini sonlandırmadan alanları kapatır.

Açı sağdan başlayarak saat yönünün tersine sayılır: sağa 0°, yukarı 90°, sola 180°, aşağı 270°. Bu alanı boş bırakırsanız çizgi işaretçiyi takip eder; böylece yalnızca uzunluğu verir ve yönü fareyle gösterirsiniz. "40+12,5" gibi toplamlar her iki alanda da çalışır. Nokta tablanın çok dışına düşecek olursa alan bunu bildirir ve başka bir değer bekler.

## Düz bir kenarı eğriltme

Düz bir çizgi seçin ve beliren çubukta {{ui:sketch.curveLine}} düğmesine tıklayın: kenar Tinkercad'de olduğu gibi bir eğriye bükülür ve iki tutamacını gösterir. Eğriyi şekillendirmek için tutamaçları sürükleyin; bir tutamaç ne kadar uzakta durursa bükülme o kadar güçlü olur. İşaretçinin altında bir tutamaç turuncuya döner ve alttaki şablon resminin yanlışlıkla taşınmaması için hemen yanına yapılan bir tıklamayı da yakalar. {{ui:sketch.straightenLine}} kenarı tekrar düzleştirir. Seçtiğiniz bir nokta {{ui:sketch.smooth}} ile yuvarlatılabilir: kendi tutamaçlarını alır ve yanındaki çizgiler eğriye dönüşür. Üç veya daha fazla nokta seçiliyken çubuktaki {{ui:sketch.curveThroughPoints}}, {{ui:sketch.smooth}} aracının çizdiği gibi ilk noktadan son noktaya kadar aradaki her noktadan geçen akıcı tek bir eğri oluşturur; iki ucun ötesindeki çizgiler olduğu gibi kalır. Diğer programlar buna "Fit curve" veya "Fit point spline" der. İkisi farklıdır: {{ui:sketch.curveLine}} seçili her kenarı kendi başına büker ve aralarındaki köşeleri korur (örneğin tek bir kenarda yay oluşturmak için); {{ui:sketch.curveThroughPoints}} ise hiç köşe bırakmadan noktaların içinden tek bir eğri geçirir (örneğin elle kopyalanmış pürüzlü bir kenarı yumuşatmak için). Bir tutamaca tıkladığınızda aydınlanır: ok tuşları onu bir ızgara adımı, [[Shift]] ile daha büyük bir adım taşır; böylece bir eğriyi hassas biçimde ayarlayabilirsiniz. Çubuktaki {{ui:sketch.flipCurve}}, eğri bir kenarın kavisini uç noktalarını birleştiren çizginin diğer tarafına geçirir; yanlış yöne kabarıyorsa işe yarar. {{ui:sketch.splitHandles}}, seçili bir eğri noktasının ya da birden fazla seçili nokta ve çizginin tutamaçlarını şekli değiştirmeden tek geri alma adımında ayırır; tutamacı olmayan keskin köşeler ve kilitli noktalar olduğu gibi kalır.

Bir nokta türünü şekliyle gösterir: **daire** yumuşak bir noktadır, **kare** tutamaçları ayrı ayrı hareket eden bir noktadır (bölünmüş tutamaçlar), **eşkenar dörtgen** tutamaçsız bir köşedir.

{{ui:sketch.select}} ile [[Alt]] tuşuna basıp bir noktaya tıklamak köşeyi yumuşak noktaya, yumuşak veya ayrılmış noktayı yeniden köşeye dönüştürür. Bir tutamağı yakalarken [[Alt]] tuşunu basılı tutarsanız iki tutamak ayrılır ve yalnızca o taraf hareket eder. [[8]], seçili yumuşak noktaların tutamaklarını ayırır.

{{ui:sketch.select}} ile [[Alt]] tuşunu basılı tutup bir çizgi üzerinde herhangi bir yeri sürükleyerek düz bir kenarı doğrudan eğriye bükebilir veya mevcut bir eğriyi canlı önizlemeyle yeniden şekillendirebilirsiniz; uç noktalar sabit kalır ve tutamaklar otomatik olarak ayarlanır (yumuşak noktalarda karşı tutamaklar hizalı kalır). Bırakmak tek bir geri alma adımı oluşturur, [[Esc]] iptal eder ve düz sürükleme çizgiyi taşımaya devam eder.

Değerler de yazılabilir. Seçili bir nokta çubukta {{ui:sketch.selectionX}} ve {{ui:sketch.selectionY}} değerlerini gösterir: Y yukarı doğru sayılmak üzere noktanın çizimin başlangıç noktasından çalışma alanının birimi cinsinden nerede durduğunu belirtir. Bir tutamaca tıkladığınızda çubuk bunun yerine {{ui:sketch.handleX}} ve {{ui:sketch.handleY}} değerlerini gösterir: tutamacın kendi noktasından ne kadar uzakta durduğunu belirtir. Yumuşak bir noktada karşıdaki tutamaç da birlikte döner. Diğer taraftaki eşleşen tutamaca aynı Y değerini ve ters işaretli X değerini verirseniz eğri tam simetrik çıkar; {{ui:sketch.mirror}} ise bir yarının tamamını tek seferde aynalar.

İki düz çizgiyi hizalamak için dönmesi gerekeni seçip çubukta {{ui:sketch.makeParallel}} veya {{ui:sketch.makePerpendicular}} düğmesine tıklayın, ardından diğer çizgiye tıklayın. Seçili çizgi, açı ne olursa olsun diğerine paralel veya dik konuma gelene kadar uçlarından biri etrafında döner ve uzunluğunu korur; diğer çizgi yerinde kalır. Kapalı bir dış hattın düz bir kenarında, şeklin tamamı biçimini koruyarak o uç etrafında döner; ancak diğer çizgi aynı şeklin bir kenarıysa yalnızca seçili kenar döner. İki çizgi bir köşede buluşuyorsa o köşe etrafında döner. Bu tek seferlik bir adımdır: hiçbir şey birbirine bağlı kalmaz, bu nedenle her iki çizgi de sonradan taşınabilir.

![L şeklindeki dış hattın alt kenarı uçlarındaki iki tutamaçla bir eğriye bükülmüş.](shot:sketch-curve)

## Açıları okuma ve yazma

**İki düz çizginin** buluştuğu bir köşe noktasına tıklayın: layerling, uzunlukların yanında aralarındaki **açıyı** küçük bir yayla birlikte derece cinsinden gösterir. Kapalı bir dış hatta bu, şeklin içindeki açıdır; bu nedenle içe doğru bir girinti 180° üzerinde okunur. Değere tıklayıp yeni bir açı yazın. İki çizgiden biri köşe etrafında dönerek uzunluğunu korur, diğeri ise yerinde kalır. Dönen çizgi kesikli olarak çizilir; [[Tab]] diğer çizgiye geçer, [[Enter]] uygular ve [[Esc]] iptal eder. Dönen çizginin uzak ucuna bağlı olan kısımlar da onunla birlikte hareket eder.

Kilitli bir nokta yerinde kalır ve yazılan bir değer bunun etrafında çalışır: bir uzunluk çizginin serbest ucunu hareket ettirir, bir açı ise uzak ucu serbest olan çizgiyi döndürür. Tek bir nokta da kilitlenebilir: seçin ve [[Ctrl]]+[[L]] tuşlarına basın. Bu şekilde bir dış hattı bir köşeden diğerine hassas biçimde oluşturabilirsiniz: bir köşeyi kilitleyin, sonraki çizginin uzunluğunu ve açısını yazın, ucunu kilitleyin ve devam edin.

Bir noktayı taşımak üç açıyı değiştirir: noktanın kendisindeki ve çizgilerinin uzak uçlarındaki iki komşu köşedeki açıları. Bu yüzden layerling o ikisini de gösterir ve her birine tıklanıp değer yazılabilir. Böylece örneğin sol üst nokta seçiliyken (bunun için hareket eden nokta odur) sol alt köşeyi 75,5° olarak ayarlayabilirsiniz. Burada da hesaplama yapabilirsiniz, örn. "90-14,5".

Bir eğrinin birleştiği veya ikiden fazla çizginin buluştuğu bir köşede açı gösterilmez. Soldaki görünüm çubuğundaki {{ui:sketch.showMeasurements}} düğmesi açıyı uzunluklarla birlikte gizler.

## Köşeleri yuvarlama veya pah kırma

= {{ui:sketch.chamferCorner}}: dış hattın bir köşesini eğik olarak keser.
= {{ui:sketch.filletCorner}}: dış hattın bir köşesini belirlediğiniz yarıçapla yuvarlar.

Bir köşe noktasına tıklayın ve {{ui:sketch.filletCorner}} veya {{ui:sketch.chamferCorner}} seçeneğini seçin. {{ui:sketch.filletRadius}} veya {{ui:sketch.chamferDistance}} için küçük bir alan belirir. Boyutu girin ve onay işaretiyle onaylayın. Bu, iki düz çizgi arasındaki köşeler için çalışır. Alan, yuvarlatma ve pah için ayrı ayrı, en son kullandığınız ölçüyle başlar; böylece sonraki köşe bir tık ve [[Enter]] ile aynısını alır.

Aynı anda birden fazla köşe de yapılabilir: bunları [[Shift]] ile tek tek tıklayarak veya etraflarına bir çerçeve çekerek seçin ve beliren çubuktan {{ui:sketch.filletCorner}} veya {{ui:sketch.chamferCorner}} seçeneğini seçin. Hepsi aynı yarıçapı veya mesafeyi alır. İki seçili köşe bir kenarı paylaştığında her biri kenarın en fazla %45'ini alır; böylece her tarafı yuvarlatılan bir dikdörtgenin her köşesi eşit çıkar. İki düz çizgi arasındaki bir köşe olmayan noktalar hariç tutulur ve mesaj kaç tane olduğunu bildirir. Tüm şeklin etrafına çekilen bir çerçeve veya içine yapılan bir tıklama, şeklin köşelerini ve çizgilerini birlikte seçer ve çubuk o zaman köşe araçlarının yanında tüm seçili çizgiler için {{ui:sketch.curveLine}} ve {{ui:sketch.straightenLine}} seçeneklerini sunar.

![Sol üstteki köşe 12 mm yarıçapla yuvarlatılmış.](shot:sketch-fillet)

## Aynalama

= Seçili nokta ve çizgilerin bir kopyasını dikey veya yatay bir eksene ya da düz bir çizgiye göre aynalar.

Noktaları ve çizgileri seçin (tıklayın, [[Shift]] ile tıklayın veya etraflarına bir çerçeve çekin) ve çubuktaki {{ui:sketch.mirror}} düğmesine tıklayın. Ardından ekseni seçin: {{ui:sketch.mirrorLeftRight}} tablanın ortasından geçen dikey eksen boyunca, {{ui:sketch.mirrorTopBottom}} yatay eksen boyunca ve {{ui:sketch.mirrorAcrossLine}} ise ardından tıkladığınız çizimdeki düz bir çizgi boyunca aynalar. Kopya diğer tarafa eklenir ve orijinal kalır; hiçbir şey birbirine bağlı değildir, bu nedenle her birini tek başına değiştirebilirsiniz. Eksen üzerinde yer alan noktalar paylaşılır; böylece uçları eksen üzerinde duran yarım bir dış hat tek bir kapalı dış hat haline gelir: bir braketin yarısını çizin, seçin, aynalayın ve gövdeyi oluşturun. Bir yardımcı çizgi iyi bir eksen oluşturur. [[Esc]] iptal eder.

## Yardımcı çizgiler

Yardımcı çizgi, gövdenin bir parçası olmadan noktaları yerleştirmenize yardımcı olur. Kesikli olarak çizilir ve hiçbir zaman dış hat olarak sayılmaz: Şeklin ötesine istediğiniz kadar uzatabilirsiniz, gövde büyümez.

- {{ui:sketch.group.draw}} grubunda {{ui:sketch.construction}} ([[6]]) düğmesini açın. Ölçü girerek oluşturduklarınız da dahil olmak üzere yeni çizgiler artık yardımcı çizgi olur. Düğmeye tekrar basıldığında normal çizgilere dönülür.
- Önceden çizdiğiniz bir çizgiye tıklayıp {{ui:sketch.makeConstruction}} seçeneğini seçtiğinizde o çizgi yardımcı çizgiye dönüşür. {{ui:sketch.makeSolid}} ise onu yeniden normal çizgi yapar. Bu özellik birden fazla seçili çizgi veya tüm bir seçili şekil için de çalışır (çerçeve çekin veya [[Ctrl]]+[[A]] tuşlarına basın): tek tıklama tüm seçili çizgileri tek bir geri alma adımında dönüştürür. Bir yardımcı çizginin bir ucundan diğer ucuna normal çizgi çizdiğinizde onun yerini alır.
- Yeni noktalar, bir yardımcı çizginin başka bir çizgiyle kesiştiği yere (bunu mavi bir halka gösterir) ve yardımcı çizginin uçlarına yakalanır. Böylece bir köşeyi hesaplama yapmadan bir orta noktaya, bir kenardan sabit bir uzaklığa veya bir kesişime yerleştirebilirsiniz.
- Yeni noktalar ayrıca eskizdeki her düz çizginin orta noktasına, her dairenin ve yuvarlatılmış köşenin merkezine ve altta gösterilen bir kutunun kenarlarının orta noktalarına da yakalanır. Sürüklenen bir nokta, kendi çizgilerinin orta noktasını yok sayar.
- Sürüklediğiniz bir seçim, hem orta noktasından hem de kendi noktalarından yakalanır: diğer çizgilerin uçlarına, köşelerine ve orta noktalarına, dairelerin ve diğer kapalı dış hatların merkezlerine, yardımcı çizgilerin kesiştiği yerlere ve alttaki gövdenin köşelerine oturur; mavi bir halka tam konumu gösterir. {{ui:sketch.addShape}} içinden yerleştirilen veya sürüklenen bir şekil de bu noktalara orta noktasından oturur. Yalnızca ızgaraya bağlı kalmak için [[Alt]] tuşunu basılı tutun.
- {{ui:sketch.group.draw}} grubundaki {{ui:sketch.fromMiddle}} ([[7]]), bir çizgiyi orta noktasından çizmenizi sağlar: Önce orta noktaya, ardından uca tıklayın; çizgi diğer tarafa da aynı uzunlukta uzanır. Orta nokta kendi başına bir nokta haline gelir. Normal çizgiler çizmek için düğmeye yeniden tıklayın.
- Bir yardımcı çizgi, dış hattı kestiği yerden bölmez. Döndürme işleminde eksenin sağında da bulunabilir.

## Eskizden gövde oluşturma

Ekstrüzyonda üst çubuktan {{ui:sketch.extrudeHeight}} değerini önceden ayarlayabilirsiniz (varsayılan 10 mm; mevcut bir gövdeyi düzenlerken geçerli yüksekliği gösterilir). {{ui:sketch.finishSketch}} düğmesine tıklayın. Dış hat, çalışma düzlemi üzerinde bir gövde olarak yükselir. Ayarlarından yüksekliğini, rengini ve diğer tüm özelliklerini başka herhangi bir şekilde olduğu gibi değiştirebilirsiniz. Gövdeyi yeniden boyutlandırdığınızda layerling bir an sonra onu eskizden yeniden oluşturur ve eskiz de onunla birlikte büyür. Böylece pah ve yuvarlatma kabul eden kesin bir gövde olarak kalır ve bir sonraki düzenlemenizde eskiz, gövdenin güncel boyutuna sahip olur.
İçinde hiçbir şey olmayan bir eskiz, tıpkı {{ui:sketch.cancel}} ile olduğu gibi {{ui:sketch.finishSketch}} ile doğrudan kapatılır. Bir gövdenin eskizini açıp içindeki her şeyi sildiyseniz, {{ui:sketch.finishSketch}} gövdeyi kaldırır; Geri Al işlemi gövdeyi geri getirir. Dış hat kapalı değilse, mesaj bunu bildirir ve siz eskizi değiştirene kadar açık uçlar kırmızı halkayla işaretlenir.

Tek bir eskizdeki birden fazla dış hat tek bir gövde oluşturur; {{ui:editor.tool.ungroup}} veya {{ui:inspector.separateParts}} her dış hattan ayrı bir gövde yapar. Her parçanın kendi eskizini koruması için bunu kenarları yuvarlamadan önce yapmak en iyisidir.

Her kapalı dış hat açıkça ayırt edilebilir olmalıdır. Örneğin bir dikdörtgenin iki köşesinin ikinci bir yolla birbirine bağlanması gibi üç veya daha fazla çizginin kesişip belirsizlik oluşturduğu yerlerde {{ui:sketch.finishSketch}} hiçbir şey oluşturmaz: Oradaki gereksiz çizgileri silene kadar söz konusu noktalar kırmızı halkayla gösterilir. Yalnızca tek bir noktayı paylaşan iki dış hat sorun oluşturmaz. Dışarı taşan bir uç gibi hiçbir kapalı dış hatta ait olmayan çizgiler gövdeye dahil edilmez ve mesajda bunlardan kaç tane olduğu belirtilir. Bir noktanın komşusunun üzerine sürüklenmesiyle uzunluğu sıfıra düşen kenarlar otomatik olarak kapatılıp kaldırılır.

= {{ui:sketch.showPartEdges}} çizim düzleminde diğer gövdelerin tüm kenarlarını gösterme, yalnızca soluk dış hatlar veya gizleme arasında geçiş yapar.

Çalışma düzlemi bir gövdenin yan yüzeyi üzerindeyse, o yüzeye baktığınız yönden çizim yaparsınız: Eskizdeki yukarı yön, tamamlanan gövdede de yukarı yöndür. Eskiz görünümündeki gövdenin soluk dış hattı, gövdenin nerede durduğunu gösterir. Çalışma düzlemi bir gövdeyi kesip geçiyorsa, eskiz görünümü bunun yerine o kesitin dış hattını gösterir; böylece içi boş bir gövde halka şeklinde görünür ve eskizi duvarlarıyla hizalayabilirsiniz. Bu dış hatların bir köşesine yakın bir yere koyduğunuz veya sürüklediğiniz bir nokta tam olarak köşeye yakalanır; bunu küçük mavi bir halka gösterir. Bu sayede çalışma düzlemi tam olarak üzerlerinde olmasa bile diğer gövdelerin kenarlarını eskize alabilirsiniz. Mevcut bir parçanın üzerinden çizim yapmak için {{ui:sketch.showPartEdges}} seçeneğini (soldaki görünüm düğmelerindeki katmanlar düğmesi) açın: Hangi yükseklikte olurlarsa olsunlar, gövdelerin tüm kenarları sanki içlerinden bakıyormuşsunuz gibi eskiz düzlemine ince ve soluk biçimde çizilir. Örneğin bir ön yüzeye yerleştirilmiş dik bir düzlem, bu şekilde ön görünümü gösterir. Bu tercih tarayıcıda saklanır.
Görünüm çubuğundaki katmanlar simgeli düğmenin üç durumu vardır: tüm kenarlarıyla parçalar, yalnızca soluk dış hatları ya da sadece engel oluyorlarsa tamamen gizlenmiş hali; gizlenen parçalara yakalama yapılmaz. Eskizdeki başka bir noktanın hizasına veya yanına yakın çizdiğiniz ya da sürüklediğiniz bir nokta onunla hizalanır ve kesikli mavi bir çizgi bunu gösterir; [[Alt]] noktayı yalnızca ızgara üzerinde tutar. Bir seçimin çerçevesi içinde, çizgilerinden hiçbirine değmeden tıklamak seçimi bırakır; böylece boş bir yer bulmak için uzaklaşmanız gerekmez.

![Dış hat bir gövdeye dönüşmüştür. Köşe yuvarlatılmıştır.](shot:sketch-result)

{{ui:inspector.editSketch}} ile değişiklik yapmak için istediğiniz zaman eskize geri dönebilirsiniz. Gövdeye çift tıklamak da Tinkercad'de olduğu gibi aynı işlemi yapar (kilitli bir gövde kapalı kalır); ayarlardaki {{ui:workspace.doubleClickOpensSketch}} bunu kapatır. Eskizi hiçbir şeyi değiştirmeden bitirirseniz gövde olduğu gibi kalır. Aksi halde yeni kenarlarla baştan oluşturulur. Yeni gövde eskisiyle aynı sayıda kenara sahip olduğu sürece (örneğin bir nokta taşındığında veya bir kenar uzatıldığında), yuvarlatma ve pahlar eski yerlerindeki kenarlara yeniden uygulanır. Bir köşe eksilir veya eklenirse bunlar uygulanmaz ve mesaj kaç tanesinin atlandığını bildirir; içi boşaltma, öteleme veya silinmiş yüzler her zaman kaybolur ve böyle bir gövdenin yuvarlatmaları ile pahları da onlarla birlikte gider. Geri Al her şeyi eski haline döndürür. 3B düzenleyicide döndürdüğünüz veya taşıdığınız bir gövde, tablada durduğu yerde, orada gördüğünüz açıyla ve tablanın ızgarası üzerinde açılır; yalnızca eğik veya aynalanmış bir gövde kendi çerçevesinde açılır.

Birden fazla dış hat içeren bir eskiz tek bir gövde oluşturur ve çakışan dış hatlar bu gövdede birleşir. Her dış hattı ayrı ayrı elde etmek için gövdeyi seçip {{ui:inspector.separateParts}} düğmesine tıklayın: Her dış hat, içindeki deliklerle birlikte kendi başına bir gövde olur ve gövdenin yüksekliğini, rengini ve konumunu korur. Her parçanın yardımcı çizgileriyle birlikte düzenlenebilen kendi eskizi vardır; böylece parçaları tek tek yükseltip alçaltabilir, sonrasında birleştirebilir veya kesebilirsiniz. Kenar işlemleri bunu engeller: Bu durumda gövde ağ (mesh) olarak parçalarına ayrılır.

**Aynı eskizden başka bir gövde türü:** Eskizin üst kısmındaki rozet eskizin neye dönüşeceğini gösterir: {{ui:sketch.modeBadgeExtrude}}, {{ui:sketch.modeBadgeRevolve}} veya {{ui:sketch.modeBadgeSweep}}. Mevcut bir gövdeyi düzenlerken bile buna tıklayıp başka birini seçebilirsiniz: Ekstrüde olarak içe aktarılan bir SVG, {{ui:sketch.modeBadgeRevolve}} seçeneğine geçtiğinizde bir vazoya veya topuza dönüşür. Eksenin diğer tarafına taşan bir dış hat, sağ kenarı eksenin üzerine gelene kadar sola kaydırılır; böylece bir SVG'nin yarım kesiti düz kenarı etrafında döner; [[Ctrl]]+[[Z]] bu kaydırmayı geri alır. Bitirdiğinizde yeni gövde, tabanı aynı yükseklikte olacak şekilde eski gövdenin yerini, adını ve rengini alır. Kenar işlemleri kaybolur.

### Döndürme

Döndürme yaparken kesitin yarısını eskizde gösterilen **eksenin soluna** çizersiniz. Hemen yanında döndürmenin 3B önizlemesini görürsünüz. Bu önizleme, gövdenin nasıl görüneceğini anında gösterir. Fareyle döndürebilir, kaydırabilir ve yakınlaştırabilirsiniz; sağ üst köşedeki küçük düğme veya üzerine çift tıklama ilk görünümü geri getirir. Dış hat kapalı olmalıdır ya da aşağıda açıklandığı gibi açık bir çizgiyi kontur olarak oluşturursunuz. Sonunda {{ui:sketch.finishRevolve}} düğmesine tıklayın. Tasarımdaki diğer gövdeler profille aynı görünümde, eksen ortada olacak şekilde önden gösterilir: Profili bunların yanına veya üstüne çizin. Gövde çizdiğiniz yerde durur ve eskizin ortasından geçen yatay çizgi zemindir: Bunun üzerine çizilen bir profil daha yüksekte duran bir gövde verir ve en alçak noktası gövdenin tabanıdır. Daha büyük bir yarıçap için profili eksenden uzaklaştırın, gerekirse tablanın kenarının ötesine taşıyın: Tabla eskizle birlikte büyür, bıraktığınızda ızgarası da uyum sağlar ve eksi düğmesi tümü sığana kadar uzaklaştırır.

Döndürülmüş bir gövde, tıpkı ekstrüde edilmiş bir gövde gibi kesin bir gövdedir: Pah ve yuvarlatma kabul eder ve bir kupa ya da vazo yapmak için içini boşaltabilirsiniz. Eski bir layerling sürümüyle döndürülmüş bir gövde ağ (mesh) yapısındadır; kesin gövdeye dönüştürmek için {{ui:inspector.editSketch}} ile açıp yeniden bitirin. Eksenin diğer tarafına taşan bir profil kesin olarak oluşturulamaz ve eskisi gibi ağ (mesh) olur. Döndürülmüş bir gövdeyi 3D düzenleyicide çevresi boyunca ya da yükseklikte ölçeklerseniz eskizi yeni boyutu alır: profil eksene dik yönde ve tabanından itibaren yükseklikte ölçeklenir, böylece eskizi yeniden düzenlediğinizde gövde verdiğiniz boyutta kalır. Profilin izleyemediği bir ölçekleme, örneğin oval bir ölçekleme, eskizi değiştirip bitirdiğinizde kaybolur; eskizi açtığınızda bir bildirim bunu söyler.

**Daha pürüzsüz yuvarlak yüzeyler: {{ui:prop.revolveSmoothness}}.** Kesin bir döndürülmüş gövde görünüm, dışa aktarım ve baskı için küçük düz yüzeylere bölünür ve büyük bir saksıda bunlar baskıda belli olabilir. Gövdeyi seçin ve özellikler panelinde {{ui:prop.revolveSmoothness}} ayarını {{ui:prop.revolveSmoothnessFine}} veya {{ui:prop.revolveSmoothnessExtraFine}} yapın: Daha fazla üçgen ve daha yavaş bir tasarım pahasına yuvarlak yüzeyler daha ince bölünür. Helis veya ağ (mesh) döndürmede bunun yerine {{ui:prop.sides}} bulunur.

**Tek bir kesintisiz hat: {{ui:prop.pitch}}.** Döndürme, dış hattını kapalı halkalara dönüştürür. Döndürülmüş gövdeyi seçin ve özellikler panelinde {{ui:prop.pitch}} değerini (tur başına yükselme mesafesini) 0'ın üzerinde bir değere ayarlayın; dış hat bunun yerine bir makaradaki filament veya bir yay gibi tek bir kesintisiz hat halinde helis olarak sarılır. {{ui:prop.sweep}} bu durumda 200'e kadar {{ui:prop.turns}} haline gelir; negatif bir sayı sola doğru sarar. Dış hattın yüksekliğinden daha yakın turlar tek bir gövdede kaynaşır, bu yüzden ince adımlı dolu bir çekirdek de çalışır. Helis bir ağ (mesh) olarak oluşturulduğundan yuvarlatma, pah ve içi boşaltma üzerinde çalışmaz; çok sayıda turda {{ui:prop.sides}} değerini düşük tutun. 0 adım değeri yeniden halkalar oluşturur.

## Yol boyunca süpürme

{{ui:sketch.sweep}}, bir dış hattı bir yol boyunca çeker: Köşeyi dönen bir kablo kanalı, bir boru hattı, bir kayış etrafındaki koruma veya bir altıgenin etrafındaki halka gibi. {{ui:sketch.group.create}} grubunda {{ui:sketch.extrude}} ve {{ui:sketch.revolve}} düğmelerinin yanında yer alır.

Aynı çalışma sayfasında iki şey çizersiniz:

- Her zamanki gibi kapalı bir dış hat olarak **kesit**. Bunu, yolun başlangıcından ileriye bakıyormuş gibi çizin: Yolun eni eskizin sağı ve solu, yukarı yön ise tamamlanan gövdedeki yukarı yöndür. İçi boş bir kesit, kanal veya boru, içinde başka bir dış hat bulunan bir dış hattır. Varsayılan olarak kesit yolun üzerinde ortalanır. Üstteki mod rozetinin yanındaki menü, bunun yerine kesitin sol veya sağ kenarını yola yerleştirmenizi sağlar ({{ui:sketch.sweepAnchorLeft}}, {{ui:sketch.sweepAnchorRight}}, yol boyunca bakıldığında); böylece bir ray çizginin bir yanında durabilir veya bir parçanın kenarını takip edebilir. Gövde, kesitin en alçak noktasıyla eskiz düzlemi üzerinde durur.

- Bir {{ui:sketch.construction}} olarak **yol**: Bunu açın ve açık veya kapalı tek bir zincir halinde çizgiler veya eğriler çizin (kapalı bir zincir halka oluşturur). Yol, eskiz düzleminde düz olarak uzanır.

![Süpürme için eskiz: kesit kapalı bir dış hat, yol ise kesikli bir yardımcı çizgi.](shot:sweep-sketch)

Kesiti, yolun başlamasını istediğiniz ucunun yakınına çizin; yol kendisine en yakın uçtan başlar. Ardından {{ui:sketch.finishSweep}} düğmesine tıklayın. Düz parçalardan oluşan bir köşe gönye birleşime dönüşür, bir eğri pürüzsüz kalır ve kesit yol boyunca dik durur. Gövde, tıpkı ekstrüde edilmiş bir gövde gibi kesindir: Yuvarlatma, pah ve STEP dışa aktarımı üzerinde çalışır. Kapalı bir dış hat veya yol eksikse ya da birden fazla ayrı yol varsa layerling bunu bildirir. {{ui:inspector.editSketch}} ile eskize geri dönüp kesiti veya yolu değiştirebilirsiniz. Yolu doğrudan bir SVG dosyasından {{ui:sketch.importSvgConstruction}} ile (açık çizgilere izin verilir), kesiti de {{ui:sketch.importSvg}} ile dosyadaki boyutlarıyla içe aktarabilirsiniz.

![Bitmiş gövde: içi boş profil yolu izler ve her köşede gönyeli birleşir.](shot:sweep-body)

**Boyutu değişen kesit: {{ui:sketch.sweepEndSize}}.** Üst kısımda, yol üzerindeki kenar menüsünün yanında bulunan alan, kesitin yolun sonunda başlangıç boyutunun yüzde kaçı olacağını belirtir. 30 değeri bir boynuz, kanca veya dal için incelerek daralır; 150 bir huni veya nozül için genişler; 100 ise boyutunu korur. Kesit, yol boyunca ve merkezine göre eşit biçimde değişir; böylece yuvarlak bir boru yolu üzerinde ortalanmış kalır; sol veya sağ kenarı yol üzerindeyse o kenar yerinde kalır. İçi boş bir kesitin duvar kalınlığı da aynı oranda değişir. Yol açık olmalıdır ve ya yalnızca köşeleri gönye birleşim olan düz çizgilerden ya da keskin köşe olmadan birleşen çizgi ve eğrilerden oluşmalıdır. Bir yay boyunca boyut tam olarak uzunluğa göre değişir; başka herhangi bir eğri boyunca arada biraz önde veya geride kalabilir, ancak sonda tekrar doğru değere ulaşır.

## Kontur olarak oluşturma

Normalde kapalı bir dış hattın içindeki alan gövdeye dönüşür. {{ui:sketch.group.finish}} bölümündeki {{ui:sketch.stroke}} ile bunun yerine belirlediğiniz genişlikte çizginin kendisini oluşturursunuz. Kontur penceresinde {{ui:sketch.strokeOn}} kutusunu işaretleyin; eskiz, ortaya çıkacak sonucu hemen gösterir.
Düğme, pencereyi açarken konturu da etkinleştirir, bu yüzden işaret zaten seçilidir; yeniden alanı oluşturmak için işareti kaldırın.

- **Kapalı bir dış hat** bir çerçeveye dönüşür. {{ui:sketch.strokeAlign}}, duvarın nerede yer alacağını belirler: çizilen çizginin üzerinde {{ui:sketch.strokeAlign.center}}, içinde {{ui:sketch.strokeAlign.inside}} veya dışında {{ui:sketch.strokeAlign.outside}}. Dış taraf tolerans için kullanışlıdır: Örneğin bir kırlangıç kuyruğu gibi bir deliğin dış hattını çizin ve baskının ihtiyaç duyduğu boşluğu elde etmek için dışa doğru 0,2 mm kontur verin.
- **Açık bir çizgi**, çizgi üzerinde {{ui:sketch.strokeAlign.center}} ya da tamamen bir tarafta yer alan bir şeride dönüşür (çizginin çizildiği yöne göre {{ui:sketch.strokeSide.left}} veya {{ui:sketch.strokeSide.right}}; böylece çizilen çizgi gövdenin bir kenarı olur). {{ui:sketch.strokeCap}} uçların nasıl görüneceğini ayarlar: {{ui:sketch.strokeCap.flat}}, {{ui:sketch.strokeCap.square}} (genişliğin yarısı kadar daha uzun) veya {{ui:sketch.strokeCap.round}}.
- {{ui:sketch.strokeJoin}} her ikisi için de geçerlidir: {{ui:sketch.strokeJoin.miter}}, {{ui:sketch.strokeJoin.round}} veya {{ui:sketch.strokeJoin.bevel}}.

Eskiz, çizilen çizgiyi korur. Tekrar açtığınızda çizgiyi ve konturu değiştirmeye devam edebilirsiniz; kutunun işaretini kaldırdığınızda yeniden alan oluşturulur. Kapalı bir dış hatta eğriler normalde gerçek eğri olarak kalır; açık bir çizgide, pahlı köşelerde veya döndürmede kısa düz parçalara bölünür.

Döndürmede kontur ince bir duvar oluşturur: Bir vazonun veya kupanın duvarını eksenin soluna **tek bir açık çizgi** olarak çizin, {{ui:sketch.stroke}} seçeneğini işaretleyip genişliği ayarlayın; döndürme işlemi o şeridi döndürür. Eksenin diğer tarafına taşan kısım eksenden kesilir.

## Dolgu ve siluet

Konturu eskizi açmadan da ayarlayabilirsiniz: Bir eskiz gövdesinin özelliklerinde {{ui:prop.sketchFill}} altından {{ui:prop.sketchFill.area}}, {{ui:prop.sketchFill.outside}}, {{ui:prop.sketchFill.inside}} veya {{ui:prop.sketchFill.center}} seçeneğini {{ui:prop.sketchLineWidth}} ve {{ui:sketch.strokeJoin}} ile birlikte seçin. Gövde bulunduğu yerde hemen yeniden oluşturulur. Bunlar Tinkercad'in SVG içe aktarma dolgu modlarıyla eşleşir: varsayılan, dış çizgi ve iç çizgi. {{ui:prop.sketchFill.grow}} alanı dolu tutar ve sivri, yuvarlak veya pahlı köşelerle her yandan çizgi genişliği kadar büyütür: Çok renkli bir baskıda bir logonun altına taban katmanı yapmak için idealdir; tek başına dış kontur yalnızca bir halka verirdi. {{ui:prop.sketchFill.shrink}} bunun tam tersini yapar: Alan dolu kalır ve kenarı delikler dahil (delikler büyür) her yandan çizgi genişliği kadar içeri çekilir. Geçmeli bir uyum için aynı eskizin kopyalarında ikisini birden kullanın: Delik çizildiği boyutta kalsın, içinden geçecek parça {{ui:prop.sketchFill.shrink}} ile 0,5 mm küçültülsün ya da aynı dış hattan kesilen bir şeklin içinde bir duvar oluşturulsun. Dış hattın izin verdiğinden büyük bir genişlik geriye hiçbir şey bırakmaz. Eskizin kontur penceresinde aynı iki seçenek {{ui:sketch.strokeAlign}} altında bulunur. Dışta, içte veya ortalanmış bir çizgiyle {{ui:prop.sketchCuttingEdge}} duvarın üstünü keskinleştirir: Üst kısmı, bir kurabiye kalıbında olduğu gibi her iki yandan 45° pah ile bu genişliğe doğru incelir. 0 değeri üstü düz bırakır; çizgi genişliğini değiştirdiğinizde keskin kenar korunur.

![{{ui:prop.sketchFill}}](shot:tool-sketch-fill)

{{ui:prop.sketchSilhouette}}, başka bir dış hattın içinde kalan her dış hattı (delikleri ve içlerindeki her şeyi) dışarıda bırakır. Yalnızca en dıştaki dış hat kalır. {{ui:prop.sketchFill.outside}} ile birlikte bir kurabiye kalıbı oluşturur: Bir SVG'yi iki kez içe aktarın; bir kez taban için alan olarak siluetle, bir kez de duvar için siluet ve dışa doğru 1 ila 2 mm kontur ile. Bu anahtar eskiz modundaki {{ui:sketch.stroke}} penceresinde de bulunur.

Gövde yeniden oluşturulduğunda kenarlardaki yuvarlatmalar ve pahlar kaybolur. {{ui:inspector.taper}} ve {{ui:inspector.twist}} kalır; koniklik, dış hatla birlikte büyür veya küçülür.

## Damgalar için eğimli duvarlar

Ekstrüde edilmiş bir eskizin duvarları diktir. Bir damga, kabartma kalıbı veya zımba ise dıştan ve içten her yerinde aynı duvar kalınlığına sahip eğimli duvarlar gerektirir. layerling'de ekstrüzyon için çıkma açısı yoktur, ancak sade dış hatlarda {{ui:inspector.taper}} sizi aynı sonuca ulaştırır. İşe yarayan bir yöntem:

1. Gereken delikle birlikte dış hattı çizin ve bundan bir gövde oluşturun. Gövdeyi çoğaltın ([[Ctrl]]+[[D]]).
2. İlk gövdede {{ui:prop.sketchSilhouette}} seçeneğini açın, böylece delik dolar; ardından {{ui:inspector.taper}} ile altını üstünden daha geniş yapın.
3. Kopyanın eskizini yeniden açın ve yalnızca deliğin dış hattı kalacak şekilde en dıştaki dış hattı silin. Eskizi bitirin, gövdeyi {{ui:inspector.hole}} olarak değiştirin ve {{ui:inspector.taper}} ile altını üstünden daha dar yapın.
4. Deliği ilk gövdenin içinde deliğin bulunduğu yere taşıyın ve ikisini gruplayın.

Artık duvarlar hem dıştan hem içten eğimlidir. Koniklik tüm dış hattı ölçekler; bu nedenle boyutları duvarların paralel gideceği şekilde seçebildiğiniz sade şekiller için tam sonuç verir, yazı gibi ince ayrıntılar için ise yalnızca bir yaklaşımdır.

## Şablon olarak resim

{{ui:sketch.addImage}} ile eskizin altına dilediğiniz zaman, hatta ilk çizgiden bile önce bir fotoğraf veya çizim yerleştirip üzerinden geçebilirsiniz. Resmin boyutunu, opaklığını ve konumunu ayarlayabilirsiniz. Resim tam yerine oturduğunda, çizim yaparken yanlışlıkla kaydırmamak için [[Ctrl]]+[[L]] ile kilitleyin. Kilitli bir resim aradan çekilir: tıklamalar altından geçer; böylece üzerindeki çizgileri ve noktaları seçebilir ve üzerlerinden seçim çerçevesi sürükleyebilirsiniz. Köşesindeki asma kilit tek tıkla kilidi açar; [[Alt]]+tıklama ise kilidi açmadan resmi seçer. Sağ kenardaki ayarları resmi kapatıyorsa başlık çubuğundan tutup sürükleyerek kenara alın; başlık çubuğuna çift tıkladığınızda yeniden yerine sabitlenir. Çizgi veya noktalarla birlikte seçilen kilitsiz bir resim onlarla birlikte taşınır (sürüklerken, ok tuşlarıyla ve konum yazarken); [[Alt]] ile sürüklemek ise resmin bir kopyasını çıkarır.

{{ui:sketch.imageBrightness}} ve {{ui:sketch.imageContrast}}, soluk veya karanlık bir fotoğrafın elle üzerinden çizilmesini kolaylaştırır. Yalnızca görüntülemeyi değiştirir; resmin kendisini ve otomatik izlemenin okuduğunu değiştirmez.

{{ui:sketch.imageAlign}} altında düz çekilmemiş bir fotoğrafı hizalayabilirsiniz:

- **{{ui:sketch.imageRotation}}:** Resmi köşelerinin dışındaki kavisli oklarla veya derece cinsinden sayısal olarak kendi merkezi etrafında döndürün. [[Shift]] ile oklar 15° adımlarla kilitlenir. Döndürme sırasında görünen halkanın içinde 22,5° adımlara, dışında ise tam derecelere kilitlenir.
- **{{ui:sketch.centreImageX}}** ve **{{ui:sketch.centreImageY}}:** Resmin merkezini X = 0 veya Y = 0 üzerine yerleştirir. Döndürme işleminde X = 0 eksen olduğundan resim bu eksene göre simetrik durur.
- **{{ui:sketch.calibrateImage}}:** Düğmesi üstte, önizlemenin hemen altında yer alır. Resimde aralarındaki mesafeyi bildiğiniz iki noktaya (örneğin bir cetvelin uçlarına veya bilinen bir çapa) tıklayın ve gerçek mesafeyi yazın. Resim, bu mesafe tam doğru olacak şekilde orantılı olarak ölçeklenir; ilk nokta olduğu yerde kalır.
- **{{ui:sketch.cropImage}}:** Çerçeve üzerindeki tutamaçlar artık resmi ölçeklemek yerine kırpar; kesilip atılan kısımlar saklanır ve {{ui:sketch.uncropImage}} ile veya bir tutamaç yeniden dışarı çekildiğinde geri gelir.

Bu dört aracın tümü yalnızca referans resme dokunur, eskize asla dokunmaz.

Resmin ayarlarındaki **{{ui:sketch.traceImage}}**, noktaları sizin yerinize yerleştirir: resimdeki şeklin (bir silüetin, logonun veya yazının) dış hattını çıkarır ve resmin üzerinde kırmızıyla gösterir; köşeler kare noktalarla, yumuşak geçişli noktalar yuvarlak noktalarla gösterilir. {{ui:sketch.traceDark}} veya {{ui:sketch.traceLight}} resmin hangi kısmının şekil sayılacağını seçer; {{ui:sketch.traceThreshold}} koyunun ne zaman açığa döneceğini, {{ui:sketch.tracePoints}} dış hatların toplamda kaç nokta alacağını (daha az nokta daha pürüzsüz eğriler verir, daha fazla nokta resmi daha yakından izler), {{ui:sketch.traceCorners}} hangi dönüş açısından itibaren bir noktanın köşe sayılacağını, {{ui:sketch.traceSpeck}} ne kadar küçük lekelerin yok sayılacağını belirler; {{ui:sketch.traceHoles}} ise A veya O harfinin ortasındaki gibi boşlukları korur. {{ui:sketch.traceApply}}, dış hatları tam olarak resmin bulunduğu yere, onun boyutu, dönüşü ve kırpma durumuyla eskize aktarır ve seçili hale getirir: bunlar taşıyabileceğiniz, eğriye çevirebileceğiniz veya silebileceğiniz sıradan noktalardır ve [[Ctrl]]+[[Z]] ile tek adımda geri alınabilirler. En iyi sonucu net kontrastta verir; arka planı karmaşık bir fotoğrafı önce kesin. Dışarıda kalan kısımlar (dış hatların çevresi, deliklerin içi ve kesilip çıkarılan alanlar) önizlemede plaka rengiyle örtülür; böylece resmin yalnızca kalacak bölümü görünür. Gevşek eğrilerin kesişmesine yol açacak kadar birbirine yakın duran dış hatlara otomatik olarak daha fazla nokta eklenir; kart bunu belirtir. Dış hattın dışında veya içinde bir kenarlık oluşturmak için eskiz gövdesine çizgilerinin dışına ya da içine kontur (stroke) verin veya tamamlanan gövdeyi öteleyin (offset).

Örneğin beyaz bir masa üzerindeki bir oyuncak fotoğrafı için {{ui:sketch.tracePart}} altında **{{ui:sketch.traceObject}}** seçeneğini seçin: arka plan, resmin kenarındaki renk olarak kabul edilir ve renkleri ne olursa olsun ondan ayrılan her şey tek bir dış hat olur; {{ui:sketch.traceThreshold}} ise bunun ne kadar belirgin şekilde ayrılması gerektiğini ayarlar. Düzgün bir arka plan üzerindeki renkli bir resim bu şekilde başlar. {{ui:sketch.tracePickAreas}} ek alanların hattını çıkarır: resimde bir alana, örneğin bir pencereye tıkladığınızda o nokta etrafındaki benzer renkteki bölge dış hat içine alınır ({{ui:sketch.traceAreaTolerance}} ne kadar benzer olması gerektiğini ayarlar). Delikler ve tıklanan alanlar {{ui:sketch.traceList}} altında listelenir; birinin üzerine gelmek onu önizlemede gösterir, ✕ listeden çıkarır ve {{ui:sketch.traceCut}} kapalıyken delik yerine yardımcı çizgi olarak çizilir. Resmin kenarına ulaşan bir alan arka plan sayılır ve alınmaz. Hiçbir eşik veya rengin ayırt edemediği kısımları (örneğin üzerindeki tekerlekler kadar koyu bir gölgeyi) {{ui:sketch.traceTrim}} kaldırır: etrafındaki köşelere tıklayın (ilk köşeye tıklamak, çift tıklamak veya [[Enter]] alanı kapatır) ve dış hat bu kesim boyunca ilerler; listede “Kesim 1” olarak görünür.

Bir evin yanındaki ağaç, karmaşık bir arka plan önündeki bir figür gibi rengin şekli geri kalandan ayırmadığı yerlerde **{{ui:sketch.traceLasso}}** şekli yakalar: kenar boyunca kabaca tıklayın; iki tıklama arasında çizgi, kıvrımlarda da dahil olmak üzere kenarı kendiliğinden izler; imleci hareket ettirirken önizleme çizginin nereden geçeceğini şimdiden gösterir. İlk noktaya tıklamak, çift tıklamak veya [[Enter]] alanı kapatır; [[Esc]] iptal eder. {{ui:sketch.traceRegionAdd}} (alan şekle eklenir) veya {{ui:sketch.traceTrim}} (alan çıkarılır) seçeneğiyle birlikte “Kement 1” olarak listelenir; her kesim aynı seçeneğe sahiptir. {{ui:sketch.tracePart}} altındaki **{{ui:sketch.traceLassoOnly}}**, şekli yalnızca bu yolla yakaladığınız kısımdan oluşturur; resmin geri kalanından hiçbir şey alınmaz.

![Nesne olarak izlenen çizilmiş bir ev; açık renkli duvarı için eşik düşürülmüş, manyetik kement ağacı kesip çıkarmış ve sekiz pencere camı delik olarak seçilmiştir.](shot:trace-house)

![Gövde haline getirilmiş ev: ağaç yok, pencereler ise boydan boya kesilmiş durumda.](shot:trace-house-body)

## Eskiz modundaki tuşlar

| Tuş | İşlev |
| --- | --- |
| [[Esc]] | not aracını bırak; aksi halde çizilen çizgiyi bitir, etkin aracı bırak ({{ui:sketch.select}} aracına dön), ardından seçimi temizle |
| [[Delete]], [[Backspace]] | seçili öğeyi sil |
| [[Ctrl]]+[[C]] | seçimi kopyala |
| [[Ctrl]]+[[X]] | seçimi kes |
| [[Ctrl]]+[[V]] | yapıştır |
| [[Ctrl]]+[[D]] | seçimi çoğalt |
| [[Ctrl]]+[[Z]] | geri al |
| [[Ctrl]]+[[Shift]]+[[Z]], [[Ctrl]]+[[Y]] | yinele |
| [[Ctrl]]+[[A]] | tüm noktaları ve çizgileri seç |
| [[Ctrl]]+[[I]] | {{ui:sketch.addImage}} |
| [[Shift]] | çizim sırasında: çizgiyi 15° adımlarla kilitle; sürükleme sırasında: hareketi tek eksende tut |
| [[X]], [[Y]] | çizerken veya sürüklerken: çizgiyi veya hareketi o eksende tut; aynı tuş yeniden bırakır |
| fare tekerleği | çizerken: yakınlaştırma, [[Z]] basılıyken biraz daha uzun veya kısa; sürüklerken: biraz daha uzun veya kısa, [[Z]] basılıyken yakınlaştırma |
| [[Alt]] | nokta yerleştirirken veya sürüklerken: yalnızca ızgara üzerinde hareket et, köşe ve orta noktalara yapışma; {{ui:sketch.select}} ile: bir noktaya tıklamak köşe ile yumuşak nokta arasında geçiş yapar, bir tutamağı sürüklemek tutamakları ayırır, bir çizgiyi sürüklemek eğriye büker, birden çok parçadan oluşan seçimi veya bir resmi sürüklemek bir kopyasını sürükler |
| rakam, [[<]], [[Tab]], [[Enter]] | çizim sırasında: bir sonraki çizginin uzunluğunu ve açısını yazıp ayarla |
| [[1]] – [[5]] | çizim yapılmıyorken: {{ui:sketch.line}}, {{ui:sketch.arc}}, {{ui:sketch.bezier}}, {{ui:sketch.smooth}} veya {{ui:sketch.freehand}} aracını seç; {{ui:sketch.select}} ve bir seçimle [[1]]–[[3]] düz/köşe, eğri veya yumuşak yapar |
| [[6]], [[7]], [[8]] | çizim yapılmıyorken: {{ui:sketch.construction}}, {{ui:sketch.fromMiddle}} ve {{ui:sketch.bezierSplit}} seçeneklerini aç/kapat; [[8]], seçili yumuşak noktaların tutamaklarını ayırır |
| [[R]] | kapalı eskizi 45° döndür |
| [[Ctrl]]+[[L]] | seçili dış hattı veya şablon resmi kilitle ya da kilidini aç |
| [[N]] | not ekle: bir sonraki tıklama notu eskize yerleştirir |
| [[Shift]]+[[N]] | notları göster veya gizle |

> **İpucu:** Yalnızca gerektiği kadar nokta çizin. İyi yerleştirilmiş az sayıda noktadan oluşan bir dış hat, çok sayıda noktanın yarattığı karmaşadan daha pürüzsüz bir gövde verir.
