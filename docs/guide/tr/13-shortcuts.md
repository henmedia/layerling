---
title: Klavye kısayolları
summary: Tüm tuşlar tek bakışta; doğrudan programdan alındığı için liste her zaman doğrudur.
---

Kısayollar, çalışma düzlemi odakta olduğu sürece çalışır. Bir alana yazı yazarken devre dışı kalırlar. Mac'te, burada [[Ctrl]] yazan her yerde [[Cmd]] geçerlidir. Tuşlar kendi dilinizdeki klavye adlarını taşır. Bir harf, klavyenizdeki harftir; başka bir alfabeye sahip klavyelerde (Kiril, Yunan, Arap, İbrani) Latin harfinin bulunduğu konumdaki tuş geçerlidir.

Düzenleyicide, {{ui:editor.group.help}} alanındaki {{ui:editor.keyboardShortcuts}} komutu aynı listeyi bir pencere olarak açar. Penceredeki yazıcı düğmesi ({{ui:shortcuts.print}}), elinizin altında hızlı bir başvuru kaynağı bulundurabilmeniz için listeyi tek başına, beyaz üzerine siyah olarak ve tüm listeyi üç sütun halinde bir A4 veya Letter kağıdının tek yüzüne yazdırır; tarayıcının yazdırma iletişim kutusu da listeyi PDF olarak kaydetme seçeneği sunar.

Pencerenin üst kısmındaki kutu listede arama yapar: yalnızca açıklaması, grubu veya tuşları yazdığınız her sözcüğü içeren kısayolları bırakır; örneğin "fillet" veya "ctrl+z" yazdığınızda sadece o satırlar kalır. Büyük-küçük harf ve aksan işaretleri fark etmez; tek bir harf veya rakam ise o tuşu ve onunla başlayan sözcükleri bulur. Kutunun sonundaki X işareti kutuyu temizler; kutu boşaltıldığında tüm liste geri gelir. Yazıcı düğmesi pencerede o an görünenleri yazdırır; bu nedenle bir aramadan sonra yalnızca bulunan kısayolları yazdırır.

![Düzenleyicideki klavye kısayolları penceresi.](shot:shortcuts)

## Komut arama

Bir aracı bulamıyor musunuz? [[Ctrl]]+[[K]] tuşlarına basın veya {{ui:editor.group.help}} alanındaki büyütece tıklayın, ardından aradığınızı yazın: bir araç ("fillet", "mirror"), bir şekil ("cylinder") veya bir komut ("export", "undo"). Ok tuşlarıyla gezinin ve [[Enter]] tuşuna basın ya da öğeye tıklayın.

![Düzenleyicinin üzerinde açılmış komut arama.](shot:command-search)

- Arama, İngilizce ve Almanca sözcükleri aynı şekilde anlar ve büyük-küçük harf ile umlaut işaretlerini yoksayar: "aushoehlen" yazdığınızda {{ui:editor.tool.hollow}} bulunur. Arama her alfabede çalışır: bir ad, arayüz dilinde göründüğü şekliyle bulunur (Japoncada "円柱"). Tam genişlikli ve yarım genişlikli harfler, katakana ve hiragana ile aksan işaretleri aynı sayılır.
- Her öğe aynı işlevi gören tuşları ve şeritte bulunduğu grubu gösterir; böylece aracın nerede olduğunu öğrenirsiniz.
- Soluk renkte görünen öğeler o anda çalıştırılamaz; bunun nedeni çoğunlukla hiçbir şeyin seçili olmamasıdır. Aramanın size aracın nerede olduğunu gösterebilmesi için listede kalmaya devam ederler.
- Bir şeklin adı, tıpkı şekiller menüsünden tıklamak gibi o şekli çalışma düzlemine ekler.
- Alan boşken arama, en son kullandığınız komutları listenin en üstünde listeler.
- Tasarımınızdaki bir gövdenin adını yazmak o gövdeyi bulur ve seçer; bu, çok parçalı tasarımlarda büyük kolaylık sağlar. Gövdeler yalnızca yazı yazmaya başladığınızda görünür.
- Kaydettiğiniz özel bir şekil de siz yazmaya başladığınızda adıyla bulunur ve tıklandığında şekiller panelindeki gibi tasarıma eklenir.
- Eskiz modunda da eskiz araçlarıyla birlikte çalışır.

Okumakta olduğunuz kılavuzun da her sayfanın üstünde bir arama kutusu vardır: bir veya iki sözcük yazdığınızda, bunların tamamını içeren bölümleri eşleşen sözcükler işaretlenmiş olarak listeler. Doğrudan o bölüme atlamak için birine tıklayın veya ilki için [[Enter]] tuşuna basın. Açılan sayfa sözcüklerinizin geçtiği her yeri işaretler ve o bölümdeki ilk eşleşmeye kaydırır; [[Esc]] tuşuna basmak veya bir işarete tıklamak vurgulamaları temizler. Tırnak içindeki sözcükler tam ifade olarak aranır: "circular arc" yalnızca bu sözcüklerin bu sırayla yan yana durduğu bölümleri listeler ve tırnak içindeki tek bir sözcük yalnızca tam sözcük olarak bulunur, daha uzun bir sözcüğün parçası olarak değil. Bu kılavuz İngiliz İngilizcesiyle yazılmıştır; arama Amerikan yazımlarını da kabul eder, yani "color" yazdığınızda "colour", "center" yazdığınızda ise "centre" bulunur.

## Kendi tuşlarınız

Komut aramasındaki herhangi bir komut kendi belirlediğiniz bir tuşa atanabilir: sürekli kullandığınız bir araç, bir şekil, {{ui:editor.tool.centerOnWorkplane}} veya {{ui:palette.openShapes}}.

1. {{ui:editor.keyboardShortcuts}} penceresini açın ve pencerenin üst kısmındaki {{ui:customKeys.title}} altında yer alan {{ui:customKeys.add}} öğesine tıklayın.
2. Komutun birkaç harfini yazıp üzerine tıklayın veya ilki için [[Enter]] tuşuna basın.
3. İstediğiniz tuşa tek başına veya [[Ctrl]], [[Alt]] ya da [[Shift]] ile birlikte basın. Harfler, rakamlar ve F1 ile F12 arasındaki tuşlara komut atanabilir.

Düzenleyicinin zaten kullandığı, tarayıcının kendine ayırdığı (örneğin [[Ctrl]]+[[W]]) veya kendi atadığınız bir tuş reddedilir ve pencere bu tuşun ne işe yaradığını bildirir. Listedeki bir tuşu değiştirmek için üzerine tıklayın, kaldırmak için yanındaki X işaretine tıklayın veya baştan başlamak için {{ui:customKeys.removeAll}} öğesini kullanın.

- Tuş, komutu tıpkı komut araması gibi çalıştırır. Çoğunlukla hiçbir şey seçili olmadığı için o anda çalıştırılamıyorsa, durum çubuğu bunu bildirir.
- Döner düğmeli bir kumanda paneli veya makro tuşları için komut olarak küçük adımlar vardır: "döndür", "taşı" veya "görünümü" yazın. Seçimi bulunduğu konumdan X, Y veya Z çevresinde 1° ya da 45° döndürür, bir eksen boyunca bir ızgara adımı taşır veya seçim korunurken görünümü döndürüp kaydırır. Bir basış bir adımdır.
- Kendi tuşlarınız komut aramasında ilgili komutların yanında ve yazdırılan listede görünür.
- Tema gibi bunlar da bu tarayıcıda saklanır. Bir eskiz aracına atanan tuş eskiz modunda, 3B düzenleyiciye ait bir tuş ise eskiz modu dışında çalışır.
- Bir alana yazı yazarken kendi tuşlarınız da diğer tüm tuşlar gibi devre dışı kalır.

## Etkileşimli Yardım

= Kısa bir açıklama görmek ve kılavuzdaki ilgili bölümü açmak için herhangi bir düğmeye, alana veya tutamaca tıklayın ([[Shift]]+[[F1]]).

Bir düğme veya alan hakkındaki açıklamayı nerede okuyacağınızı bulamıyor musunuz? Bırakın program sizi oraya götürsün. {{ui:editor.group.help}} alanındaki soru işaretine tıklayın veya [[Shift]]+[[F1]] tuşlarına basın. İmleç bir soru işaretine dönüşür ve altında kalan öğe dış hatla vurgulanır.

- Bir düğmeye, alana, anahtara, tutamaca, şerit grubuna veya bir pencerenin başlık çubuğuna tıklayın. Öğe normalde yaptığı işlemi **yapmaz**. Bunun yerine, öğenin adını, bu kılavuzun onunla ilgili bölümünün kısa bir özetini, ondan bahseden en fazla iki ek yeri ve {{ui:interactiveHelp.open}} düğmesini içeren küçük bir pencere açılır.
- Yardım, etrafındaki pencerenin tamamını değil, işaret ettiğiniz öğeyi kapsar. Kendi adı olmayan bir öğe, çevresindeki en yakın öğenin adını kullanır; bir pencere içinde ise o pencerenin soru işaretine yönelir.
- {{ui:interactiveHelp.open}}, kılavuzu yeni bir sekmede doğrudan o bölümde açar. Orada bölüm, başlığından sonuna kadar renkli bir çerçeveyle vurgulanır; böylece nerede başlayıp nerede bittiğini görürsünüz.
- Kılavuzda öğe hakkında bir bilgi yoksa, pencere bunu belirtir ve {{ui:interactiveHelp.search}} seçeneğini sunar.
- [[Esc]] tuşuna basmak veya soru işaretine tekrar tıklamak bu moddan çıkar. Dokunmatik ekranda üzerine gelme (hover) yoktur: bir öğeye dokunmak pencereyi doğrudan açar.
- {{ui:whatsNew.footerLink}} penceresi bu mod açıkken de her zamanki gibi çalışır: kaydırabilir, bağlantılarını açabilir ve kapatabilirsiniz. [[Esc]] önce bu pencereyi kapatır, moddan ancak ondan sonra çıkar.

Pencere, diğer pencereler gibi başlık çubuğundan sürüklenerek taşınabilir. Program, ilgili bölümü öğenin adına göre — bir düğmedeki etiket, bir alanın adı — bulur; çünkü bu kılavuz her düğmeyi programda geçtiği adıyla yazar. Bunu, her kılavuz sayfasının üstündeki kutuyla aynı arama üzerinden, kullandığınız dilde arar ve tamamen tarayıcınızda çalışır.

{{shortcuts}}
