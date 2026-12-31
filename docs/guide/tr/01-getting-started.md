---
title: Başlarken
summary: Boş bir sayfadan 3D yazıcınız için ilk parçanıza, beş dakikada, hesap olmadan ve hiçbir şey kurmadan.
---

layerling, doğrudan tarayıcınızda çalışan bir 3D baskı tasarım programıdır. Basit şekillerden bir parça oluşturur, içine delikler açar, kenarları yuvarlatır ve dilimleyicinize gönderirsiniz. Kurulacak hiçbir şey yoktur ve kayıt olmanız gerekmez. Tasarladığınız her şey bilgisayarınızda kalır.

![layerling başlangıç sayfası: üstte "Yeni 3D tasarım oluştur", altta tasarımlarınız ve hızlı başlangıç kılavuzu.](shot:start-page)

## Tasarım oluşturma

[layerling.com](https://layerling.com/) adresini açın. Başlangıç sayfasında {{ui:dashboard.createDesign}} öğesine tıklayın. Düzenleyici, her şeyin üzerinde şekillendiği ızgaralı boş bir çalışma düzlemiyle açılır.

Üzerinde çalışmaya devam edeceğiniz bir dosyanız zaten varsa {{ui:dashboard.importGeometry}} seçeneğini kullanın. Bu seçenek hem layerling tasarımları (`.lyl`) hem de STL, OBJ, 3MF, STEP, SVG, DXF, PNG veya JPG dosyaları için çalışır. Dosyayı dosya yöneticisinden başlangıç sayfasına sürükleyip bırakabilirsiniz.

Tüm tasarımlarınız daha sonra bir önizleme resmiyle başlangıç sayfasında görünür. Tarayıcınızın depolama alanında saklanır ve her değişiklikten sonra otomatik olarak kaydedilirler; bu yüzden bir kaydet düğmesi yoktur. **layerling, tarayıcıda saklanan tasarımlar için hiçbir sorumluluk kabul etmez.** Tarayıcı çökebilir veya bir tarayıcı güncellemesi sorunlara yol açabilir; bu nedenle tasarımlarınızı zaman zaman başlangıç sayfasındaki {{ui:dashboard.backupAll}} ile yedekleyin ya da dosya olarak kaydedin. Bir yedek {{ui:dashboard.restoreBackup}} ile geri yüklenir. Tasarımları bir dosyaya nasıl paketleyeceğiniz ve başkalarına nasıl aktaracağınız [Dosyalar ve kaydetme](chapter:files-and-saving) bölümünde anlatılmıştır. Bir hatırlatıcı isterseniz ayarlardan (başlık satırındaki dişli çark simgesi) {{ui:workspace.confirmTabClose}} seçeneğini açın: tarayıcı, açık bir tasarım içeren sekme kapatılmadan veya yeniden yüklenmeden önce size sorar. Bu ayar bu tarayıcıdaki her tasarım için geçerlidir.

## Bir bakışta düzenleyici

![Alanları etiketlenmiş düzenleyici: üstte şerit, solda görünüm küpü ve altında görünüm çubuğu, yanlarında durum mesajı ve nesne listesi, sağda seçili şeklin özellikleri.](shot:editor-areas)

- **Üstte** **şerit** yer alır. Göreve göre sıralanmıştır: {{ui:editor.group.clipboard}}, {{ui:editor.group.history}}, {{ui:editor.group.shapes}}, {{ui:editor.group.visibility}}, {{ui:editor.group.combine}}, {{ui:editor.section.mirrorPattern}}, {{ui:editor.section.splitShape}}, {{ui:editor.section.edgesWalls}}, {{ui:editor.section.surface}}, {{ui:editor.group.arrange}}, {{ui:editor.group.print}} ve {{ui:editor.group.file}}; {{ui:editor.group.help}} bunun üzerinde, başlık satırında bulunur ve sekmelerin yanındaki ev simgesi başlangıç sayfasına geri götürür; hemen yanındaki artı düğmesi ({{ui:dashboard.createDesign}}) ise doğrudan yeni bir tasarım başlatır. Pencere tüm gruplar için çok dar olduğunda, en az kullanılanlar kendi adları altında tek bir düğmede katlanır ve altında grubun renginde küçük bir ok görünür: üzerine gelin veya dokunun; araçları altında açılır. Katlanmış {{ui:editor.group.history}} buna istisnadır: düğmesinin kendisi {{ui:editor.tool.undo}} aracıdır ve yalnızca altındaki ok {{ui:editor.tool.redo}} ile diğerlerini açar. {{ui:editor.group.shapes}} düğmesinde de aynı ok bulunur: fareyi üzerinde beklettiğinizde şekil kitaplığı açılır ve düğmeye tıklamadığınız, kitaplıkta çalışmadığınız veya kitaplığı sabitlemediğiniz sürece fare ayrıldıktan kısa süre sonra tekrar kapanır. Sağ üstte, büyütecin solundaki raptiye ise tüm grupları açık tutar. Soluk görünenler de dahil olmak üzere bir simgenin adını görmek için üzerine gelin; {{ui:interactiveHelp.title}} ({{ui:editor.group.help}} altındaki soru işareti veya Shift+F1) bir tıklamayla herhangi birini açıklar ve bu kılavuzdaki ilgili bölümüne götürür. Örneğin bir şeklin özelliklerinde, şekil kitaplığında veya araç pencerelerinde gördüğünüz küçük soru işaretlerinin her biri doğrudan bu kılavuzdaki eşleşen bölüme gider. Soluk bir simge ayrıca ne beklediğini de söyler; örneğin {{ui:editor.needs.oneBody}} veya {{ui:editor.needs.locked}}. Bir aracı bulamıyor musunuz? [[Ctrl]]+[[K]] tuşlarına basın ve adını yazın; boş bir tasarım görünümün alt kısmında bunu size hatırlatır.
- **Ortada** çalışma düzlemi bulunur. Şekilleri buraya yerleştirir, çekerek biçimlendirir ve sonucu görürsünüz.
- **Sağda** seçili şeklin **özellikler paneli** yer alır: renk, boyutlar, konum ve şekli oluşturan diğer her şey. Sayı yazmak sürüklemekten daha kesindir.
- **Solda** **görünüm çubuğu** ve üzerinde **görünüm küpü** bulunur. Bunlar sahne içinde hareket etmenizi sağlar; ayrıntılar için bkz. [Görünüm ve çalışma düzlemi](chapter:view-and-workplane).
- **Görünüm çubuğunun yanında** tasarımdaki her şekli içeren **nesne listesi** açılır ([[Ctrl]]+[[Shift]]+[[O]]). Ayrıntılar için bkz. [Seçme ve düzenleme](chapter:select-and-arrange).
- **Görünümün sol üst köşesinde** layerling size bir şey söylemek istediğinde, örneğin bir aracın sizden sonraki adımda ne beklediğini bildirmek için **durum mesajı** görünür. Söylenecek bir şey olmadığında orada görünmez. Birleştirme gibi bir adımdan sonra kısaca ne yapıldığını söyler ve {{ui:shortcuts.undo}} seçeneğini sunar; ayarlardaki {{ui:workspace.showStepNotices}} bu mesajları kapatır.
- **Araç pencereleri**, yuvarlatma, çoğaltma veya içini boşaltma gibi bir aracı başlattığınızda çalışma düzleminin üzerinde açılır. Bir şeyi kapattığında başlık çubuğundan sürükleyip kenara çekebilirsiniz.
- **En üstte** {{ui:editor.modeGeometry}} ile {{ui:editor.modeSketch}} arasında geçiş yapar, tasarımı yeniden adlandırır ve dil ile renk şemasını seçersiniz.

## Çalışma alanı çevresindeki düğmeler

Adını görmek için bir düğmenin üzerine gelin. Bir düğmenin ne yaptığından emin değilseniz {{ui:editor.group.help}} alanındaki {{ui:interactiveHelp.title}} düğmesine ([[Shift]]+[[F1]]) ve ardından o düğmeye tıklayın. En çok sorulanlar şunlardır.

### Yapıştır

{{ui:editor.tool.paste}} ([[Ctrl]]+[[V]]), {{ui:editor.tool.copy}} ile kopyaladığınızı tasarıma ekler. {{ui:common.duplicate}} tek adımda kopyalar ve yapıştırır. Yapıştırma işlemi her parçayı önceki yerinin biraz yanına koyar. Başka bir programdan gelen parçalar tabladan çok uzağa düşebilir; bunun için ayarlarda, {{ui:workspace.controls}} altında {{ui:workspace.pasteCentered}} seçeneği vardır: yapıştırma bu durumda parçaları çalışma düzleminin ortasında bir araya getirir ve üzerine bırakır. Belirli bir noktaya yapıştırmak için oraya sağ tıklayıp {{ui:contextMenu.pasteHere}} seçeneğini seçin veya o noktaya işaret edip [[Ctrl]]+[[Shift]]+[[V]] tuşlarına basın. Parçalar o zaman merkezleri o noktaya gelecek şekilde bir araya gelir ve çalışma düzleminin üzerinde durur. {{ui:inspector.snapGrid}} açıkken ikisi de ızgaranın adımlarına uyar: ızgara üzerinde duran bir parçanın kopyası da ızgara üzerinde durur.

### Sil

{{ui:common.delete}} ([[Delete]]) seçili şekilleri kaldırır. {{ui:editor.tool.undo}} onları geri getirir.

### Grubu çöz

{{ui:editor.tool.ungroup}} ([[Ctrl]]+[[Shift]]+[[G]]), seçili grubu yeniden kendisini oluşturan şekillere ayırır. Birden fazla ayrı dış hat içeren bir eskizden oluşturulan gövdeyi de her dış hat için kendi eskizine sahip ayrı bir gövdeye böler.

### Çalışma alanı ayarları

{{ui:editor.workspaceSettings}}, çalışma alanının ayarlarını açar: birim, tabla boyutu, yazıcı, ızgara, renkler, ışık ve daha fazlası. Ayrıntılar için bkz. [Görünüm ve çalışma düzlemi](chapter:view-and-workplane).

### Tema

En üstteki {{ui:common.theme}}, layerling görünümünü seçer: sisteminizle aynı, açık, gümüş, koyu veya grafit.

### Tasarımı yeniden adlandır

= {{ui:dashboard.nameAndDescription}} tasarımın hem adını hem açıklamasını düzenlemek için tek bir pencere açar.

{{ui:editor.renameProject}}: en üstteki adın yanında bulunan kalem simgesi. Yeni adı yazın ve [[Enter]] tuşuna basın. Yanındaki {{ui:dashboard.nameAndDescription}} düğmesi, her ikisi için, ad ve açıklama için tek bir pencere açar.

### Tasarım adı

Tasarımın adı ({{ui:confirm.projectName}}) en üstte yer alır. Üzerine tıklayın, yazın ve [[Enter]] ile adı onaylayın.

### Görünürlük seçenekleri

Göz simgesinin yanındaki ok olan {{ui:editor.visibilityOptions}}, neleri gösterebileceğinizi veya gizleyebileceğinizi içerir: nesne listesi, gizlediğiniz her şey, seçim dışındaki her şey ({{ui:contextMenu.hideOthers}}), notlar ve baskının sarkma bölgeleri. Ayrıntılar için bkz. [Seçme ve düzenleme](chapter:select-and-arrange).

### Seçileni gizle

{{ui:editor.tool.hideSelected}} ([[Ctrl]]+[[H]]) seçili şekilleri gizler. Tasarımda ve nesne listesinde kalırlar; {{ui:editor.visibilityOptions}} onları yeniden gösterir.

### Komut ara

{{ui:palette.open}}: aradığınız şeyi — bir aracı, şekli veya ayarı — yazın ve sonuca tıklayın.

### Görünüm çubuğunu gizle

{{ui:camera.hide}} soldaki görünüm çubuğunu katlayarak çalışma alanına daha fazla yer açar; {{ui:camera.show}} çubuğu geri getirir.

### Hizalama ızgarası

Özelliklerin en altındaki {{ui:inspector.snapGrid}}, taşıma ve yeniden boyutlandırmanın yaslandığı adımdır. Yanındaki küçük **mm | in** anahtarı birimi değiştirir. Ayrıntılar için bkz. [Görünüm ve çalışma düzlemi](chapter:view-and-workplane).

### Birim ve ölçek

{{ui:inspector.snapGrid}} yanındaki **mm | in** anahtarı bu tasarım için birimi, tablanın ızgarasını ve hizalama adımını değiştirir. Tasarımda yapı taşları varsa veya **stud** birimi kullanılıyorsa yanlarında üçüncü bir {{icon:BrickUnitIcon}} düğmesi belirir. Etkin birimin düğmesi ayarlarda seçtiğiniz ölçeği gösterir (mm veya in yerine cm, m ya da ft) ve ipucu tam ölçeği verir, örneğin 1:10 (santimetre).

### Alt bilgi

Pencerenin en altında: {{ui:dashboard.sponsor}} projeyi destekleyebileceğiniz sayfaya götürür; {{ui:dashboard.userGuide}} bu kılavuzu açar; {{ui:dashboard.faq}} sık sorulan sorular sayfasını açar; {{ui:dashboard.forum}} sorular, fikirler ve hata bildirimleri için ayrılan yere (GitHub üzerindeki tartışmalar, Almancada drucktipps3d forumu) götürür; **Facebook** oradaki kullanıcı grubuna götürür; {{ui:editor.bugReport}} hata bildirimi için bir ZIP dosyası oluşturur; **GitHub** GitHub üzerindeki projeye yönlendirir ve sürüm numarası sürüm notlarını açar. Künye ve gizlilik politikası bağlantıları, kullandığınız layerling kopyasını kim çalıştırıyorsa ona aittir. Başlangıç sayfasında {{ui:dashboard.shortcutsLink}} klavye kısayolları listesini açar; künye ve gizlilik politikası altındaki küçük satırda, marka notunun yanındadır. Başlangıç sayfasında **Facebook** bağlantısının yanındaki **Logos**, indirilebilir logolara, profil afişlerine ve rozetlere götürür.

### Odak modu

= Başlık satırını ve alt bilgiyi gizleyerek çalışmaya daha fazla alan açar; kompakt odak çubuğundaki çıkış düğmesi veya [[Ctrl]]+[[Shift]]+[[F]] geri getirir.

Küçük bir ekranda {{ui:focusMode.enter}}, başlık satırını ve alt bilgiyi çalışma alanına verir: sağ üstte dışa bakan iki oklu düğme, [[Ctrl]]+[[Shift]]+[[F]] veya komut arama bu modu açar. Şerit yukarı kayar ve görünüm pencerenin kenarına kadar uzanır. Şeridin altındaki küçük bir çubuk başlangıç sayfası için ev simgesini, {{ui:dashboard.createDesign}} için artı düğmesini, {{ui:editor.modeGeometry}} ve {{ui:editor.modeSketch}} sekmelerini, büyüteci, ayarları ve odak modunu kapatan içe bakan iki oklu düğmeyi tutar; çubuğu tutamağından başka bir yere sürükleyebilirsiniz, tutamağa çift tıklamak onu yerine geri koyar. layerling bu seçimi bu tarayıcıda hatırlar ve tarayıcı tüm ekranı kapladığında (F11) kendiliğinden odak moduna geçer.
Çubuk ayrıca tasarımın adını da gösterir; odak modundan çıkmadan tasarımı yeniden adlandırmak için adına tıklayın.
Fare imlecini pencerenin alt kenarında kısa süre beklettiğinizde alt bilgi görünümün üzerine açılır; uzaklaştırdığınızda kısa süre sonra yeniden gizlenir.

### Önizleme ve sunum

Modele çevresindeki düzenleyici olmadan bakmak için [[Ctrl]]+[[Alt]]+[[P]] {{ui:viewMode.preview}} görünümünü açar: şerit, başlık satırı, alt bilgi, nesne listesi, özellikler ve kamera çubuğu kaybolur; ızgarasıyla çalışma düzlemi ve görünüm küpü kalır. [[Ctrl]]+[[Alt]]+[[F]] {{ui:viewMode.presentation}} görünümünü açar: yalnızca model kalır, çalışma düzlemi ve seçim olmadan, tarayıcı da ekranı doldurur; bir tasarımı göstermek veya temiz bir ekran görüntüsü için. Aynı tuş, [[Esc]] ya da sağ üstteki düğme her şeyi eski haline getirir; ikisi de komut aramasında da var. Açık bir çizimde de çalışırlar: önizlemede çizmeye devam edersiniz ve [[Esc]] önce çizgiyi, aracı ve seçimi, sonra görünümü bitirir; sunum yalnızca çizimi gösterir, kaydırılıp yakınlaştırılabilir, döndürme olmadan. Sunumda [[T]] veya {{ui:viewMode.turntable}} düğmesi görünümü modelin etrafında yavaşça döndürür; göstermek ya da kısa bir ekran videosu için. Fareyle sürüklemek onu tutar. Birden fazla baskı tablası varsa döner tabla geçerli tablanın parçaları etrafında döner; sunumdan çıktığınızda önceki görünüm ve yakınlaştırma geri gelir. Yanındaki {{ui:viewMode.save}} tam bir turu, örneğin bir müşteriye gönderilecek bir dosyaya dönüştürür: 12 saniyelik bir video veya birçok e-posta ve forumda kendiliğinden oynayan hareketli bir GIF. Gördüğünüz açı ve yakınlaştırmayla başlar, yalnızca modeli gösterir ve tasarımın adını alır; [[Esc]] iptal eder. {{ui:viewMode.background}}, beyaz veya çok açık parçalar öne çıksın diye sunuma kendi rengini verir: hazır renklerden biri, renk alanından herhangi bir renk veya onaltılık bir değer. Seçim bir sonraki sefer için kalır ve kaydedilen dosyada da geçerlidir, düzenleyici ise kendi arka planını korur; {{ui:viewMode.backgroundEditor}} bunu geri alır. Bir eskiz, sayfasının rengi üzerinde gösterilir. {{ui:viewMode.text}}, modelin yanındaki bir köşeye adı, müşteri ve tarih gibi birkaç satır koyar; renkleri siz seçersiniz, arkasında kutu olabilir de olmayabilir de. Bu satırlar kaydedilen dosyada da yer alır. Tasarıma aittir ve onun `.lyl` dosyasıyla birlikte gider; dosyayı verdiğiniz herkes bunları okuyabilir. {{ui:viewMode.explode}}, parçaları bir kaydırıcıyla birbirinden ayırır ve nasıl birleştiklerini gösterir: {{ui:viewMode.explodeAll}} seçilince ortadan dışarıya, yoksa X, Y veya Z boyunca. Bir eksen boyunca ilk parça yerinde kalır, diğerleri üst üste durdukları sırayla ondan uzaklaşır; bir kutuda bu Z'dir ve üstünde kart, kapak ve vidalar bulunur. Bir paketin parçaları ayrı ayrı, bir grup ise tek parça olarak hareket eder. Kaydedilen dosya parçaları kaydırıcının bıraktığı gibi gösterir. Tasarım değişmez ve her sunum 0 % ile başlar.

![Önizleme kipi: yalnızca ızgaralı çalışma düzlemi, görünüm küpü ve model kalır; sağ üstte Önizlemeden çık düğmesi vardır.](shot:preview-mode)

## İlk parçanız

Örnek olarak delikli bir küp yapalım.

1. Şeritte {{ui:editor.addShape}} öğesine tıklayın ve {{ui:shape.box}} seçin. Şekil artık fare işaretçinize tutunmuştur. Çalışma düzlemine bir tıklama onu yerine bırakır.
2. Sağ tarafta boyutları ayarlayın; örneğin 40 mm uzunluk, 40 mm genişlik ve 20 mm yükseklik.
3. Aynı şekilde ortaya, 14 mm çapında ve 30 mm yüksekliğinde bir {{ui:shape.cylinder}} yerleştirin. Baştan başa geçmesi için küpten daha yüksek olmalıdır.
4. Silindiri seçin ve sağdaki {{ui:inspector.hole}} öğesine tıklayın. Yarı saydam hale gelir: katı cisim artık malzeme çıkaran bir araca dönüşmüştür.
5. Her iki şekli seçin ve {{ui:editor.tool.group}} öğesine tıklayın. Küpte artık bir delik vardır.

![Silindir bir deliktir ve küpün üstünden dışarı taşmaktadır.](shot:hole-before)

![Gruplandırmadan sonra küpün içinde bir delik oluşur.](shot:hole-after)

Delikler, yuvalar ve cepler bu şekilde yapılır. [Katılar ve delikler](chapter:solids-and-holes) bölümü bunu ayrıntılı olarak açıklar.

## Son ziyaretinizden bu yana yenilikler

= Her sürümdeki yeniliklerin listesini en yenisi en üstte olacak şekilde açar.

Bir güncellemeden sonra layerling uygulamasını yeniden açtığınızda, başlangıç sayfasındaki bir kart son gelişinizden bu yana eklenenleri listeler: o zamandan beri çıkan her sürüm, en yenisi en üstte. Uzun bir aradan sonra kartın içinde aşağı kaydırabilirsiniz. Bunların altında {{ui:whatsNew.earlier}}, son ziyaretinizden önceki sürümleri de ekler. {{ui:whatsNew.dismiss}} ile kapatın; bir sonraki güncellemeye kadar bir daha görünmez. Başlangıç sayfasının alt bilgisindeki {{ui:whatsNew.footerLink}} en son eklenenleri istediğiniz zaman yeniden gösterir. Düzenleyicide sağ üstteki {{ui:editor.guide}} yanındaki {{ui:whatsNew.footerLink}} düğmesi veya komut arama aynı listeyi açar; yenilikleri denerken tasarımınızın yanında açık kalır. Tarayıcı gördüğünüz son sürümü hatırlar ve sizinle ilgili hiçbir bilgi dışarı çıkmaz.

Zaman zaman bunun üzerinde ikinci bir kart görünür: layerling yazarından bir duyuru; örneğin yanıtların daha yavaş geleceği bir ara hakkında. Yalnızca geçerli olduğu günler boyunca görünür ve {{ui:announcement.hide}} onu kaldırır. Bazıları, örneğin bir bayram kutlaması, ilk günlerde ekranda kalır ve ancak ondan sonra gizlenebilir.

Kendi bilgisayarınızda veya sunucunuzda çalışan bir layerling kopyasında, "Güncelleme mevcut" bildiriminde bir {{ui:update.previewShow}} düğmesi bulunur; bu düğme, kurulumdan önce güncellemenin neler getirdiğini listeler. Liste yalnızca düğmeye bastığınızda GitHub'dan alınır.

## Tasarımdan baskıya

Parçanız hazır olduğunda {{ui:editor.export}} öğesine tıklayın, STL veya 3MF seçin ve dosyayı indirin. Dosyayı dilimleyicinizde açın; örneğin Bambu Studio, PrusaSlicer, OrcaSlicer veya Cura. Ayarlarda yazıcınızı seçerseniz, tasarlarken parçanın baskı tablasına sığıp sığmadığını görebilirsiniz. Ayrıntılar için bkz. [Baskı](chapter:printing).

> **İpucu:** Tinkercad'den geliyorsanız yolunuzu çabuk bulacaksınız: tabla, şekiller, katı ve delik, gruplandırma, hizalama ve aynalama neredeyse aynı şekilde çalışır. Yeni olanlar çoğunlukla pah ve yuvarlatma, içini boşaltma, vida dişleri ve eskizlerdir. Kendi Tinkercad tasarımlarınızı da yanınızda getirebilirsiniz; bkz. [Dosyalar, kaydetme ve paylaşma](chapter:files-and-saving).
