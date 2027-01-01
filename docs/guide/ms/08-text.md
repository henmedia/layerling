---
title: Teks dan huruf melengkung
summary: Huruf timbul atau terukir dalam lapan rupa taip atau fon anda sendiri, dan jika mahu di sepanjang lengkung anda sendiri atau lengkok bulatan, seperti pada syiling, penutup atau cincin.
---

## Menambah teks

Pilih {{ui:shape.text}} dalam pustaka bentuk dan letakkannya. Dalam medan {{ui:prop.text}} di sebelah kanan, taip apa yang sepatutnya ditulis. Tetapan di bawah:

- **{{ui:prop.font}}:** Lapan rupa taip tersedia: Multilanguage, Sans, Serif, Script, Monospace, Rounded, Stencil (huruf yang dibentuk daripada garis lurus) dan Japanese (Zen Maru Gothic). Teks baharu bermula dalam Sans. Huruf beraksen seperti ä, ö, ü, é dan simbol € terdapat dalam setiap rupa taip, begitu juga kana, kanji lazim serta banyak kanji jarang yang digunakan dalam nama seperti 澤, 槇 dan 檜: nama Jepun berfungsi dalam setiap rupa taip dan pada tanda nama. Huruf Jepun dimuat turun pada kali pertama sesuatu teks memerlukannya (kanji jarang dalam fail kedua, hanya apabila sesuatu teks mengandungi huruf tersebut), jadi teks sedemikian akan memaparkan tanda soal buat seketika. Huruf tersebut disimpan pada komputer selepas itu, jadi bahasa Jepun juga berfungsi di luar talian mulai saat itu. Bahasa Cina turut berfungsi: aksara ringkas dan tradisional seperti 说明书 dan 說明書 diambil daripada Resource Han Rounded, dalam fail tambahan yang dimuat turun dengan cara yang sama, hanya yang diperlukan oleh teks. Fon anda sendiri boleh ditambah di atasnya, lihat [Fon anda sendiri](#your-own-fonts) di bawah. Supaya setiap teks baharu bermula dengan fon lain, termasuk fon anda sendiri, pilih fon itu pada satu teks dan klik {{ui:inspector.saveDefaults}}.
Jika fon yang dipilih tiada sesuatu aksara dan melukis tanda soal sebagai ganti, petunjuk di bawah {{ui:prop.font}} menyenaraikan aksara yang tiada.
- **{{ui:nameTag.letterSize}}:** Saiz huruf pada platform, dalam X dan Y, dilihat dari atas; diukur dari bawah hingga ke atas huruf besar. Saiz ini juga tertera di sebelah teks yang dipilih: klik padanya di situ untuk menaip saiz lain. Peluncur boleh digerakkan sehingga 60 mm; huruf yang lebih besar sehingga 400 mm boleh ditaip terus.
- **{{ui:prop.height}}:** Ketebalan huruf, dalam Z: sejauh mana huruf timbul keluar dari permukaan.
- **{{ui:prop.bevel}}:** Membulatkan bucu huruf supaya kelihatan lebih lembut. Dengan {{ui:prop.segments}} anda menentukan bilangan langkahnya.
- **{{ui:nameTag.letterEdge}}:** membulatkan atau menyerongkan tepi atas huruf, seperti pada tanda nama: {{ui:nameTag.edge.none}}, {{ui:nameTag.edge.round}} atau {{ui:nameTag.edge.chamfer}}, dengan {{ui:nameTag.letterEdgeSize}} (0.4 mm sebagai permulaan, paling tinggi menyamai ketinggian teks dan sehingga 5 mm). Ia pergi lebih jauh daripada {{ui:prop.bevel}}, tetapi hanya sejauh kelebaran lejang huruf: jika sesuatu lejang lebih nipis daripada dua kali ganda saiz tersebut, tepinya akan berakhir dengan bahagian atas yang lebih sempit. Bahagian bawah kekal rata supaya huruf tunggal boleh digamkan kemudian. Dalam fail STEP, tepi sedemikian terdiri daripada muka-muka rata yang kecil. Apabila sesuatu tepi dipilih, ia menggantikan {{ui:prop.bevel}}.
- **{{ui:prop.textEdgeSide}}:** dipaparkan sebaik sahaja tepi dipilih: {{ui:prop.textEdgeSide.top}} (lalai, bahagian bawah rata seperti di atas), {{ui:prop.textEdgeSide.bottom}} atau {{ui:prop.textEdgeSide.both}}. Bahagian bawah adalah untuk teks yang anda gunakan sebagai lubang bagi memotong huruf terbenam keluar daripada jasad lain: {{ui:nameTag.edge.chamfer}} yang sama besar dengan kedalaman potongan memberi setiap huruf alur berbentuk V, yang dicetak tanpa jambatan walaupun pada dinding sisi. Jika sesuatu lejang lebih nipis daripada dua kali ganda saiz tersebut, potongannya hanya kekal lebih cetek, seperti dengan mata penghala berbentuk V; pada teks padu yang berdiri di atas tapak cetak, lejang sedemikian akan bermula di udara, dan medan itu memaklumkannya. Dengan {{ui:prop.textEdgeSide.both}}, setiap tepi paling tinggi ialah separuh daripada ketinggian teks (masih sehingga 5 mm). Pembulatan di bahagian bawah tergantung pada tapak cetak, jadi {{ui:nameTag.edge.chamfer}} mencetak dengan lebih kemas di situ. Lapisan tanda nama mengekalkan tepinya di bahagian atas.
- **Panjang:** Satu teks boleh memuatkan sehingga 250 aksara. Huruf mengekalkan saiznya dan baris menjadi sepanjang yang diperlukan; untuk memendekkannya, kecilkan hurufnya. {{ui:nameTag.letterEdge}} berfungsi pada teks sehingga 40 aksara, kerana pada teks yang lebih panjang ia akan mengambil masa beberapa minit untuk dibina.
- **Saiz:** Anda menetapkan panjang dan lebar baris seperti mana-mana bentuk lain. Seret pemegang atau taip dimensinya.
- **{{ui:prop.textSpacing}}:** Ruang antara huruf di samping jarak sedia ada dalam fon, dalam peratus daripada saiz huruf: 0 membiarkannya seperti yang ditetapkan oleh fon, nilai di atasnya menjarakkan huruf lebih jauh, dan di bawahnya (sehingga -50) lebih rapat, yang sering diperlukan oleh fon anda sendiri. Huruf mengekalkan saiznya dan kotak mengikut baris, pada teks lurus dan melengkung. Jarak ini tidak dikenakan pada bahasa Arab dan Ibrani, yang hurufnya bersambung.
- **{{ui:prop.textStretch}}:** Dimatikan pada mulanya: huruf mengekalkan kadarnya dan berada di tengah bingkai, jadi bingkai yang ditarik lebih lebar atau lebih dalam daripada keperluan perkataan kekal lebih besar daripada huruf. Hidupkannya dan huruf diregangkan untuk mengisi seluruh bingkai dalam kedua-dua arah: huruf besar boleh dijadikan lebih rendah atau lebih sempit, seperti dalam Tinkercad. Ini adalah untuk teks lurus; teks melengkung mempunyai saiz hurufnya sendiri.
- **{{ui:prop.textKerning}}:** Merapatkan pasangan huruf yang meninggalkan terlalu banyak ruang di antaranya, seperti AY, AV, LT atau To, diukur daripada bentuk huruf dalam setiap fon, termasuk fon anda sendiri. Teks baharu bermula dengan tetapan ini dihidupkan; teks yang dibuat sebelum ia wujud mematikannya supaya tiada apa yang bergerak dalam reka bentuk yang disimpan. Huruf mengekalkan saiznya dan kotak mengikutinya. Ia berfungsi pada teks lurus dan melengkung, tetapi tidak pada teks menegak, bahasa Arab, Ibrani, Jepun, Cina atau Korea.
- **{{ui:prop.textVertical}}:** Menyusun huruf dari atas ke bawah, setiap satu di tengah satu baris tegak, untuk papan tanda pada bingkai pintu atau nama memanjang pada pen. Kotak bertukar tegak dan huruf mengekalkan saiznya; {{ui:prop.textSpacing}} menetapkan jurang di antaranya. Pada teks melengkung, huruf membentuk lajur di sepanjang sisi kiri bulatan, setiap satunya berdiri tegak; {{ui:prop.textInwardColumn}} meletakkan lajur tersebut di sisi kanan.

![Tetapan sebuah teks: teks itu sendiri, jenis huruf, saiz dan ketinggian huruf, dengan lebih banyak medan di bawah.](shot:text-settings)

Teks pada mulanya ialah satu jasad tunggal. Jika anda mahu mengolah huruf secara berasingan, klik {{ui:inspector.separateParts}}. Selepas itu setiap huruf menjadi bentuknya sendiri.

**Huruf tunggal pada satu garis:** {{ui:nameTag.letterSize}} ialah tinggi huruf besar, manakala ukuran pada satah kerja ialah ukuran bingkai di sekeliling huruf. Oleh itu, pada saiz huruf yang sama, bingkai “a” lebih rendah daripada bingkai “b” atau “g”. Jika huruf yang dibuat sebagai teks berasingan perlu sepadan, pilih semuanya dan tetapkan {{ui:nameTag.letterSize}} dalam panel di sebelah kanan, bukannya memberi bingkainya ukuran yang sama. {{ui:inspector.alignBaseline}} dalam panel yang sama kemudian meletakkan teks yang dipilih pada satu garis tulisan, dengan ekor “g” di bawahnya. Teks yang dikunci kekal di tempatnya, jika tiada, teks yang dipilih dahulu. Buat satu baris pada satu masa.

**Beberapa baris:** Satu teks hanya memuatkan satu baris. Untuk papan tanda atau plak dengan beberapa baris, buka kad {{ui:textBlock.title}} di bawah tetapan: taip baris-baris di bawah {{ui:textBlock.lines}}, pilih {{ui:textBlock.align}} ({{ui:textBlock.align.left}}, {{ui:textBlock.align.center}} atau {{ui:textBlock.align.right}}), {{ui:textBlock.gap}} dan {{ui:textBlock.step}} - pada 80 %, setiap baris adalah seperlima lebih kecil daripada baris di atasnya. Butang tersebut menjadikan setiap baris satu teks tersendiri di bawah baris di atasnya, dalam fon, ketinggian dan isian teks ini; baris pertama menggantikan tempat teks ini. Selepas itu, setiap baris boleh diberi saiz, fon atau warna sendiri. Lebih cepat: [[Alt]]+[[Enter]] dalam medan {{ui:prop.text}} membuka kad dengan baris baharu di tempat kursor berada. Satu baris sahaja dalam kad menukar teks itu sendiri dengan {{ui:textBlock.changeText}}.

Tepi teks juga boleh diserong atau difilet, sama ada lurus atau melengkung, lihat [Melicinkan bucu dan mengosongkan jasad](chapter:edges-and-hollowing). Gunakan saiz kecil seperti 0.2 hingga 0.5 mm, kerana lejang huruf adalah sempit.

## Fon anda sendiri

Senarai di bawah {{ui:prop.font}} memaparkan setiap fon dalam hurufnya sendiri, dengan perkataan daripada teks anda, supaya anda melihat rupanya sebelum memilih. Dalam tetingkap di bawah, semua fon menunjukkan namanya dalam hurufnya sendiri. Kekunci anak panah dan [[Enter]] berfungsi dalam senarai, dan menekan sesuatu huruf akan melompat ke fon seterusnya yang bermula dengan huruf itu.

Selain lapan fon terbina dalam, anda boleh menggunakan mana-mana fon anda sendiri: fail fon daripada komputer anda atau, dalam Chrome dan Edge, fon yang dipasang pada komputer anda. Pilih {{ui:font.manage}} di bahagian bawah {{ui:prop.font}}. Tetingkap {{ui:font.title}} akan dibuka.

- **{{ui:font.addFile}}** menerima fail TrueType (`.ttf`), fail OpenType (`.otf`) atau fail WOFF (`.woff`). Anda juga boleh menyeret fail itu terus ke dalam tetingkap.
- **Pada Windows** fon yang dipasang terletak dalam folder Fonts (`C:\Windows\Fonts`). Dialog fail pelayar menyembunyikannya. Sebaliknya, buka folder tersebut dalam Explorer dan seret fon ke dalam tetingkap {{ui:font.title}}. Fon yang dipasang untuk anda sahaja terletak dalam `%LOCALAPPDATA%\Microsoft\Windows\Fonts`, yang turut dipaparkan oleh dialog fail. Pada Mac, fon terletak dalam `/Library/Fonts` dan `~/Library/Fonts`.
- **{{ui:font.fromSystem}}** menyenaraikan fon yang dipasang pada komputer anda. Pada kali pertama, pelayar akan bertanya sama ada layerling boleh membacanya. Medan carian mencari fon dengan pantas, satu klik akan memilihnya.

Jika teks dipilih, ia akan terus mendapat fon baharu tersebut. Jika tidak, fon akan muncul di bawah {{ui:prop.font}} dalam kumpulan {{ui:font.customGroup}}, dan {{ui:font.use}} dalam tetingkap akan menerapkannya pada teks yang dipilih. Fon anda sendiri berfungsi seperti fon terbina dalam: teks pada lengkok bulatan, serongan dan filet pada bucu serta eksport STEP semuanya berfungsi dengan cara yang sama. Huruf yang tiada dalam sesuatu fon akan diambil daripada Sans.

### Bahasa Arab dan Ibrani

Bahasa Arab, Parsi, Urdu dan Ibrani ditulis dari kanan ke kiri: huruf pertama berada di sebelah kanan, dan dalam teks bercampur seperti "Name عربي" hanya perkataan Arab yang berjalan ke belakang, manakala digit kekal seperti biasa. Huruf Arab bersambung dengan huruf di sebelahnya mengikut peraturan tulisan tersebut, dan lam-alif menjadi ligatur. Ini memerlukan fon yang mempunyai huruf-huruf ini; fon terbina dalam tidak mempunyainya. Tambahkan fon anda sendiri, seperti Arial, Tahoma atau Segoe UI pada Windows, atau fon percuma seperti Noto Naskh Arabic, Noto Sans Arabic atau Amiri. Tanda baris berada pada huruf yang berkaitan. Teks pada lengkok bulatan, garis luar, siluet, lapisan dan tanda nama berfungsi dengannya seperti mana-mana teks lain.

### Apa yang berfungsi dalam pelayar mana

| Pelayar | Pilih fail fon | Fon daripada komputer |
| --- | --- | --- |
| Chrome dan Edge pada komputer, termasuk aplikasi layerling yang dipasang | ya | ya, selepas pelayar bertanya |
| Firefox | ya | tidak |
| Safari pada Mac | ya | tidak |
| Tablet dan telefon | ya, daripada fail peranti | tidak |

Halaman web tidak dibenarkan membaca fon yang dipasang begitu sahaja. Hanya Chrome dan Edge mempunyai kebenaran untuknya, dan hanya pada halaman selamat, melalui `https` seperti di layerling.com. Apabila layerling dijalankan melalui `http`, misalnya pada pelayan anda sendiri atau sebagai pemasangan Docker dalam rangkaian rumah anda, {{ui:font.fromSystem}} tiada; seret fon dari Explorer dalam keadaan itu. Dalam pelayar lain anda memilih fail fon dari folder fon, dengan hasil yang sama. Jika anda menolak soalan tersebut dalam Chrome atau Edge, benarkannya semula dalam tetapan tapak, di sebalik ikon mangga di sebelah kiri alamat.

layerling tidak dapat membaca fail WOFF2 (hampir selalu ada versi TTF atau OTF), koleksi fon (`.ttc`, beberapa fon dalam satu fail) atau fon emoji berwarna. Daripada fon yang sangat besar, layerling mengambil 8000 aksara, bermula dengan aksara lazim bagi bahasa fon tersebut: aksara GB2312 daripada fon Cina ringkas, aksara Big5 daripada fon tradisional, dan kanji daripada fon Jepun. Fon yang dibuat untuk kedua-dua jenis bahasa Cina mengikut bahasa pelayar. Fon boleh ubah dibaca dalam tetapan lalainya, biasanya ketebalan biasa (regular).

Sesetengah fon, terutamanya fon skrip dan fon boleh ubah, melukis huruf daripada lejang yang bertindih. layerling menggabungkannya menjadi satu garis luar yang bersih apabila membaca fon, supaya jasad kekal boleh dicetak. Huruf sedemikian kemudiannya dibentuk daripada bahagian lurus yang sangat pendek dan bukannya lengkung; ia tidak ketara.

### Di mana fon disimpan

Fon anda sendiri kekal **dalam pelayar ini pada komputer ini**. Pelayar lain atau komputer lain tidak mengetahuinya sehingga anda menambahkannya di sana juga. Mengosongkan data tapak pelayar turut memadamkan fon tersebut. Dalam tetingkap {{ui:font.title}}, ikon tong sampah memadamkan fon daripada pelayar. Reka bentuk anda tidak kehilangan apa-apa kerananya, seperti yang ditunjukkan dalam bahagian seterusnya.

### Berkongsi reka bentuk dengan fon anda sendiri

Sesuatu reka bentuk **tidak menyimpan fail fon**, hanya garis luar A hingga Z dan a hingga z, yang menjadi asas saiz dan jarak hurufnya, serta aksara lain yang digunakan oleh teksnya, termasuk dalam langkah sejarah yang terdahulu. Jika teks berbunyi "Café 2", huruf Latin, é dan 2 dibawa bersamanya. Perkara ini terpakai bagi setiap cara reka bentuk disimpan: dalam pelayar, pada pelayan anda sendiri, sebagai fail `.lyl` dan dalam {{ui:myShapes.title}}.

Jadi:

- **Reka bentuk dibuka dengan betul di mana-mana sahaja**, termasuk pada komputer tanpa fon tersebut. Teks kelihatan sama dan boleh dialihkan, dipusingkan, diskalakan dan difilet.
- **Huruf baharu memerlukan fon tersebut.** Jika seseorang tanpa fon itu menaip huruf yang tidak dibawa oleh reka bentuk tersebut, layerling akan melukisnya daripada Sans. Di bawah {{ui:prop.font}}, fon itu kemudian ditandakan {{ui:font.fromDesign}}. Menambahkan fail fon mengembalikan semua huruf.
- **Eksport hanya menyimpan geometri.** STL, 3MF, OBJ, STEP dan SVG mengandungi jasad dan garis luar, bukan fon.
- **Versi layerling yang lebih lama** belum mengenali fon sendiri dan melukis teks sedemikian dalam Multilanguage.

**Lesen:** Fon dilindungi oleh hak cipta, dan lesennya menyatakan apa yang boleh anda lakukan dengannya. Garis luar huruf terbenam ialah apa yang dibawa oleh fail PDF daripada sesuatu fon, dan kebanyakan lesen membenarkannya. Reka bentuk sentiasa membawa A hingga Z dan a hingga z; PDF biasanya hanya menyimpan huruf yang digunakannya. Namun, sesetengah fon komersial melarang perkongsian walaupun bagi satu huruf. Sebelum anda berkongsi atau menerbitkan reka bentuk dengan fon anda sendiri, semak lesen fon tersebut. Fon percuma seperti fon daripada Google Fonts (kebanyakannya di bawah SIL Open Font License) boleh dikongsi tanpa risau. Bagi bahagian yang dicetak atau STL yang dieksport, ia tidak lagi menjadi isu: kedua-duanya tidak lagi mengandungi fon, hanya geometri.

## Timbul atau terukir

- **Timbul:** Letakkan teks pada permukaan dan himpunkannya bersama jasad. Ia tumbuh keluar sebagai relief.
- **Terukir:** Tukar teks kepada {{ui:inspector.hole}}, biarkan ia masuk sedikit ke dalam permukaan dan himpunkannya bersama jasad. Huruf tersebut kemudian akan terukir.

Untuk tulisan pada permukaan sisi, letakkan satah kerja pada permukaan itu terlebih dahulu, lihat [Paparan dan satah kerja](chapter:view-and-workplane).

## Stensil: jambatan untuk bahagian tengah huruf

Apabila memotong menembusi plat, huruf seperti O, A dan B kehilangan bahagian tengahnya: ia terletak longgar di dalam huruf dan terjatuh. {{ui:stencilBridges.title}} menahannya pada plat dengan jambatan kecil, seperti pada stensil.

![Stensil: jambatan kecil menahan bahagian tengah huruf B, O dan A.](shot:stencil)

1. Tukar teks kepada {{ui:inspector.hole}}, biarkan ia menembusi plat dan pilih kedua-duanya, sama ada dihimpunkan atau tidak.
2. Klik {{ui:stencilBridges.title}} dalam kumpulan {{ui:editor.section.splitShape}} pada reben, klik kanan pilihan itu, atau carinya dengan [[Ctrl]]+[[K]]. Jambatan dipaparkan dalam warna jingga di tempat ia akan diletakkan.
3. Tetapkan {{ui:stencilBridges.width}} dan {{ui:stencilBridges.count}}. {{ui:stencilBridges.height}} bermula pada ketebalan plat; jambatan yang lebih rendah terletak rata dengan bahagian bawah, di tengah atau rata dengan bahagian atas plat, seperti yang dinyatakan oleh {{ui:stencilBridges.position}}. Pada stensil semburan, jambatan di bahagian atas meninggalkan ruang di bawahnya untuk cat.
4. {{ui:stencilBridges.apply}} menghimpunkan jambatan bersama plat.

Setiap jambatan ialah kotak biasa: buka kumpulan untuk mengalihkan satu jambatan, memadamkan satu atau menambah jambatan anda sendiri. Jika anda menukar teks kemudian, pilih kumpulan itu dan klik {{ui:stencilBridges.title}} sekali lagi; jambatan baharu menggantikan yang lama. Teks yang terukir dan tidak menembusi tidak mendapat jambatan, kerana tiada apa yang terjatuh di situ. Bagi pemotong laser atau pemplot, eksport DXF dan SVG menambah jambatan yang sama, lihat [Fail, menyimpan dan berkongsi](chapter:files-and-saving).

## Garis luar, siluet dan lebih lebar

Teks tidak semestinya dibina sebagai huruf berisi. {{ui:prop.textFill}} dalam sifat menawarkan pilihan yang sama seperti Tinkercad:

- **{{ui:prop.textFill.filled}}:** huruf seperti sedia ada.
- **{{ui:prop.textFill.outline}}:** garis di sepanjang garis luar huruf, separuh di dalam dan separuh di luarnya.
- **{{ui:prop.textFill.outer}}:** garis di sekeliling bahagian luar huruf.
- **{{ui:prop.textFill.inner}}:** garis di bahagian dalam huruf.
- **{{ui:prop.sketchFill.grow}}:** huruf berisi, lebih tebal sebanyak lebar garis di sekelilingnya; huruf yang bersentuhan bergabung menjadi satu kepingan.
- **{{ui:prop.sketchFill.shrink}}:** huruf berisi, lebih nipis sebanyak lebar garis di sekelilingnya, contohnya sebagai kelegaan untuk tatahan.

Dengan pilihan selain {{ui:prop.textFill.filled}}, dua tetapan muncul tepat di bawah senarai: {{ui:prop.sketchLineWidth}} menetapkan ketebalan garis, atau sebanyak mana huruf menjadi lebih lebar atau lebih sempit, manakala {{ui:sketch.strokeJoin}} menentukan bagaimana ia melingkari bucu ({{ui:sketch.strokeJoin.round}}, {{ui:sketch.strokeJoin.bevel}} atau {{ui:sketch.strokeJoin.miter}}). Di bawahnya, {{ui:prop.sketchSilhouette}} menutup lubang dalam O, A atau e.

Dengan garis di luar, garis berpusat atau {{ui:prop.sketchFill.grow}}, kotak teks membesar sementara huruf mengekalkan saiznya. Jika {{ui:prop.sketchFill.shrink}} tidak meninggalkan apa-apa daripada huruf, amaran di bawah {{ui:prop.textFill}} akan memaklumkannya; teks kosong tidak memotong apa-apa dan ditinggalkan daripada eksport. {{ui:prop.bevel}} dan {{ui:prop.segments}} hanya wujud untuk huruf berisi.

## Lapisan dan tag nama

Tag nama untuk cetakan pelbagai warna ialah teks berlapisan: huruf di bahagian atas, di bawahnya teks yang sama tetapi sedikit lebih lebar dalam warna kedua, dan di bahagian paling bawah ialah plat tanpa lubang dalam warna ketiga. layerling menghasilkannya dalam satu klik:

- **Tag nama baharu:** pilih {{ui:shape.nameTag}} dalam pustaka bentuk dan letakkannya. Ia tertulis "Nama" dalam huruf putih pada bingkai merah dan plat gelap.
- **Daripada teks sedia ada:** pilih teks tersebut dan klik {{ui:nameTag.makeLayers}} di bahagian atas tetapannya.

Semua tetapan tag berada dalam kad {{ui:nameTag.title}}, di bahagian atas tetapan:

- **{{ui:prop.text}}** dan **{{ui:prop.font}}**, termasuk fon anda sendiri. Tag akan membesar mengikut perkataan.
- **{{ui:nameTag.letterSize}}:** tinggi huruf besar, dalam mm. Semua lapisan mengikut bersama dan kekal sejajar. Peluncur boleh digerakkan sehingga 60 mm; huruf yang lebih besar sehingga 400 mm boleh ditaip terus.
- **{{ui:iconTag.iconWidth}}:** lebar tag siap pada titik terlebarnya, tanpa tab gelang kunci, dalam mm. Huruf akan membesar atau mengecil untuk memadaninya; lebar tambahan sesuatu lapisan membiarkan saiz huruf seperti sedia ada. Teks melengkung, diregangkan, dan dari atas ke bawah tidak mempunyai medan ini. Satu baris lebih ke bawah pada kad menunjukkan {{ui:iconTag.finishedSize}}, termasuk tab.
- **{{ui:nameTag.logo}}:** logo syarikat atau kelab di sebelah huruf, contohnya untuk lencana nama. Klik {{ui:nameTag.logoAdd}} dan pilih fail SVG, PNG atau JPG; gambar dikesan garisannya seperti pada tag ikon. {{ui:nameTag.logoPlace}} meletakkannya {{ui:nameTag.logoPlace.left}}, {{ui:nameTag.logoPlace.right}} atau {{ui:nameTag.logoPlace.top}} huruf, dan {{ui:nameTag.logoSize}} menetapkan sisinya yang lebih panjang dalam mm. Logo dicetak dalam satu warna, mempunyai barisnya sendiri di bawah huruf dalam {{ui:nameTag.layers}} dan setinggi huruf; lapisan di bawah mengelilingi huruf dan logo bersama-sama, dan lebar siap mengira logo juga. Hanya teks lurus, bukan menegak atau melengkung.
- **{{ui:prop.textVertical}}:** menegakkan tag dengan huruf tersusun di bawah satu sama lain, bersama semua lapisannya.
- **{{ui:nameTag.twoLines}}:** memecahkan nama pada ruang pertama dan meletakkan perkataan satu di bawah yang lain, setiap baris dipusatkan. Huruf mengekalkan saiznya; nama satu perkataan kekal dalam satu baris. Bukan untuk teks tegak atau melengkung.
- **{{ui:nameTag.plate}}:** menjadikan setiap lapisan di bawah huruf sebuah segi empat tepat di sekeliling keseluruhan teks dan logo, bukannya mengikuti bentuk huruf. Lebar tambahan lapisan menentukan jidar dan membulatkan sudut. Teks lurus sahaja.
- **{{ui:nameTag.cable}}:** saluran di bahagian bawah supaya tag boleh ditekan pada kabel (USB, rangkaian) dan kekal di situ sebagai label kabel (Discussion #2887). {{ui:nameTag.cableDiameter}} ialah diameter kabel yang diukur dengan angkup vernier; kelonggaran pencetak ditambah. {{ui:nameTag.cableGrip}} ialah sebanyak mana bukaan di bawah lebih sempit daripada kabel: lebih banyak memegang lebih kuat tetapi lebih sukar ditekan. Saluran melalui sepanjang tag di bawah tengah huruf, dengan hujung 45° di atas, jadi tag dicetak dengan huruf ke atas tanpa sokongan; lapisan bawah dibuat setebal yang diperlukan saluran, dan baris di bawah diameter memberitahu ketebalan dan lebar bukaan. Untuk teks lurus sahaja dan tidak bersama teks di belakang.
- **{{ui:nameTag.layers}}:** satu baris bagi setiap lapisan, dari atas ke bawah. Setiap baris mempunyai warna (klik petak berwarna), berapa banyak lapisan itu lebih lebar daripada huruf, ketinggiannya, dan {{ui:nameTag.noHoles}}, yang mengisi lubang dalam huruf seperti O dan A. {{ui:nameTag.corners}} menetapkan cara lapisan yang lebih lebar mengelilingi bucu huruf: {{ui:nameTag.corner.round}}, {{ui:nameTag.corner.bevel}}, atau {{ui:nameTag.corner.miter}}. Baris teratas ialah huruf itu sendiri. **+** menambah lapisan di bahagian bawah, **–** membuang lapisan paling bawah. Satu tag mempunyai dua hingga enam lapisan. Petak berwarna membuka pilihan warna asas di bawah barisnya; {{ui:inspector.custom}} di situ ialah pemilih warna pelayar itu sendiri.
- **{{ui:nameTag.keyring}}:** memberikan lapisan bawah tab lurus dengan hujung bulat dan lubang untuk gelang kunci; tab membesar mengikut saiz lubang. Lubang 3 mm, iaitu lalai, menghasilkan tab selebar 6.5 mm yang menonjol keluar 6.75 mm, dengan pinggir lubang 2 mm dari pinggir lapisan bawah. Pilih {{ui:nameTag.keyringDiameter}} dan {{ui:nameTag.keyringSide}}: {{ui:nameTag.side.left}}, {{ui:nameTag.side.right}}, atau {{ui:nameTag.side.top}}. {{ui:nameTag.side.free}} mengeluarkan lubang daripada tag dan meletakkan {{ui:nameTag.keyringTab}} tersendiri di sebelahnya, dalam warna dan ketinggian lapisan bawah: bentuk biasa yang boleh anda alihkan dan putarkan dengan pemegangnya ke mana-mana bahagian yang diperlukan oleh tag. Setelah berada di tempatnya, {{ui:nameTag.keyringTabFix}} dalam sifatnya menjadikannya sebahagian daripada tag terdekat, tepat di kedudukan itu: lubang menembusi setiap lapisan yang dicapainya, cupingnya bersambung dengan lapisan bawah, dan kedua-duanya kekal mengikut bucu huruf itu apabila perkataan atau saiz berubah. {{ui:nameTag.side.free}} mengeluarkan semula tab itu di tempat asalnya, untuk dialihkan sekali lagi. Lubang menembusi setiap lapisan yang disentuhnya, dan tab bergerak bersama apabila anda menukar perkataan, saiz huruf, atau fon. {{ui:nameTag.keyringAlong}} mengalihkan tab ke atas atau ke bawah di sepanjang sisinya (di sepanjang bahagian atas: ke kiri atau ke kanan), sehingga ke had sebelum ia terkeluar dari sisi; 0 ialah bahagian tengah. Gunakannya apabila bahagian tengah sisi bertemu ruang kosong, seperti di sebelah huruf J, dan alihkan tab ke bahagian huruf yang menganjur keluar. {{ui:nameTag.keyring2}} menambah tab dan lubang kedua di sisi lain untuk menggantung tag dari kedua-dua hujung; ia bermula di sisi bertentangan dan mempunyai {{ui:nameTag.keyringDiameter}}, {{ui:nameTag.keyringSide}} dan {{ui:nameTag.keyringAlong}} tersendiri. Kedua-dua tab juga boleh berkongsi satu sisi, contohnya bahagian atas: pilih {{ui:nameTag.keyringSide}} yang sama untuk lubang kedua, maka tab pertama bergerak ke permulaan sisi dan yang kedua ke hujungnya, supaya tag tergantung lurus; peluncur {{ui:nameTag.keyringAlong}} kemudian berhenti di tempat kedua-dua tab akan bersentuhan.
- **{{ui:nameTag.letterEdge}}:** membulatkan atau menyerongkan pinggir atas huruf pada lapisan teratas, mengikut kemasan tag bercetak: {{ui:nameTag.edge.none}}, {{ui:nameTag.edge.round}}, atau {{ui:nameTag.edge.chamfer}}, dengan {{ui:nameTag.letterEdgeSize}} (0.4 mm pada mulanya, paling tinggi menyamai ketinggian lapisan dan sehingga 5 mm). Ia berfungsi untuk setiap fon, pada teks sehingga 40 aksara. Pinggir itu adalah sebahagian daripada jaringan huruf, jadi alat pinggir menganggap teks sedemikian sebagai jaringan, yang bagi teks sehalus ini adalah berat; pilih pinggir di sini sebaliknya. Dalam fail STEP, pinggir ini terdiri daripada muka-muka rata yang kecil.
- **{{ui:nameTag.flush}}:** membenamkan huruf dan bingkai ke dalam lapisan bawah, supaya semua warna berakhir pada satu muka rata; cetak tag dengan muka menghadap ke bawah pada plat. Lapisan bawah ialah pembawa: ketinggiannya ialah ketebalan keseluruhan tag. {{ui:nameTag.flushDepth}} menetapkan sedalam mana lapisan di atasnya masuk, secara keseluruhan, 0.8 mm pada mulanya, mencukupi untuk kebanyakan PLA; filamen yang lebih lut cahaya (PETG, sesetengah warna putih) memerlukan lebih dalam, jadi buat cetakan ujian. Semasa ia dihidupkan, ketinggian lapisan atas dikelabukan.
- **{{ui:tagBack.front}} | {{ui:tagBack.back}}:** suis di bahagian atas kad. {{ui:tagBack.back}} meletakkan teks di bahagian bawah, seperti nombor telefon atau alamat e-mel sekiranya gelang kunci hilang: Enter memulakan baris baharu, baris dijajarkan di tengah, dan {{ui:tagBack.size}}, {{ui:tagBack.depth}} serta {{ui:tagBack.fill}} menetapkan rupanya. Huruf dibenamkan ke dalam lapisan bawah dan dicerminkan supaya ia dibaca dengan betul apabila anda membalikkan tag ke sisi, dan memilih {{ui:tagBack.back}} menunjukkan tag yang diterbalikkan di tempatnya, manakala plat dan paparan kekal seperti sedia ada. Dengan {{ui:tagBack.fill}}, bahagian tersendiri dalam warna itu mengisinya separas permukaan; dalam 3MF, ia menjadi bahagian dan warnanya yang tersendiri. Satu baris tunggal kekal tepat di tengah; dua baris atau lebih yang tidak muat di situ akan dialihkan ke atas atau ke bawah. Jika masih tidak muat, huruf akan dikecilkan, sehingga minimum 2.5 mm, dan kad akan menyatakan pada ketinggian mana ia dilaraskan; {{ui:tagBack.size}} ketika itu ialah had maksimumnya. Hanya bahagian yang masih tidak muat walaupun pada 2.5 mm akan dipotong 1 mm di dalam pinggir, dan kad akan memaklumkannya. Di bawah {{ui:tagBack.font}}, bahagian belakang boleh mempunyai fonnya sendiri; bahagian belakang tag nama mengikut fon tag melainkan anda memilih fon lain ({{ui:tagBack.fontSame}} ialah pilihan pertama). Fon biasa di bahagian belakang membantu apabila fon tulisan tangan menjadikan alamat e-mel terlalu lebar. Teks melengkung tidak mempunyai bahagian belakang.

![Tag nama dengan nama pada dua baris di atas plat segi empat tepat, dengan tetapan kad Tag nama di sebelahnya.](shot:name-tag-plate)

![Tag nama yang diterbalikkan: sisi Belakang kad dengan nombor telefon dan alamat e-mel, serta teks yang dibenamkan ke bahagian bawah.](shot:name-tag-back)

![Tag nama yang diterbalikkan: saluran untuk kabel merentangi seluruh panjang bahagian bawahnya; suis Saluran kabel dan diameter kabel ada pada kad di sebelah kanan.](shot:name-tag-cable)

Setiap perubahan dipaparkan serta-merta. Tag ialah satu himpunan: ia bergerak sebagai satu kesatuan, dan setiap lapisan kekal sebagai jasad tersendiri dalam warnanya sendiri, sebagaimana yang diperlukan oleh perisian penghiris untuk cetakan pelbagai warna. Untuk membulatkan atau menyerongkan pinggir satu lapisan, klik {{ui:group.editBundle}} dan pilih lapisan tersebut, lihat [Memecahkan pinggir dan menggeronggang jasad](chapter:edges-and-hollowing).

### Banyak tag nama sekaligus

Taipkan nama-nama ke dalam {{ui:textLayers.names}}, satu nama bagi setiap baris, sehingga seratus nama. Butang di bawah menunjukkan berapa banyak tag yang akan dihasilkan, contohnya "Buat 12 tag nama". Setiap tag mendapat lapisan, saiz huruf, dan lubang gelang kunci yang sama serta menjadi objeknya yang tersendiri; semuanya disusun dalam baris di bawah tag pertama, berjarak 5 mm antara satu sama lain. Teks biasa juga mempunyai senarai nama, lebih ke bawah dalam tetapannya.

## Tag ikon

Tag ikon ialah tag yang sama dengan ikon SVG dan bukannya huruf: bentuk hati, awan, atau logo kelab. Ikon di bahagian atas, di bawahnya garis luar yang sama sedikit lebih lebar dalam warna kedua, dan di bahagian paling bawah ialah plat tanpa lubang.

![Tag ikon: bentuk hati di bahagian atas, bingkai lebih lebar dalam warna kedua dan plat dengan lubang cincin kunci.](shot:icon-tag)

- **Tag ikon baharu:** pilih {{ui:shape.iconTag}} dalam pustaka bentuk. Satu tetingkap kecil akan terbuka: klik {{ui:iconTag.browse}}, pilih fail SVG, PNG, atau JPG, semak gambar tersebut, taipkan {{ui:iconTag.width}} bagi tag itu (pada titik terlebarnya, tanpa tab gelang kunci: saiz ikon dikira daripadanya) dan klik {{ui:iconTag.ok}}. Tag akan diletakkan di tengah-tengah plat, dalam lapisan yang sama seperti tag nama baharu.
- **Daripada jasad lakaran:** SVG yang diimport, atau lakaran yang anda lukis, mempunyai {{ui:nameTag.makeLayers}} di bahagian atas tetapannya.

Kad {{ui:iconTag.title}} di bahagian atas tetapan mengandungi:

- **{{ui:iconTag.replace}}:** meletakkan ikon daripada fail lain (SVG, PNG, atau JPG) pada tag; lapisan dan lebar kekal seperti sedia ada.
- **{{ui:iconTag.iconWidth}}:** lebar tag siap pada titik terlebarnya, tanpa tab gelang kunci, dalam mm. Ikon dan lapisan di atas lapisan bawah mengikut bersama dan kekal sejajar; lapisan yang lebih lebar menjadikan ikon lebih kecil, bukan menjadikan tag lebih lebar.
- **{{ui:nameTag.layers}}:** baris-baris seperti pada tag nama - warna, berapa banyak lebih lebar, {{ui:nameTag.corners}}, ketinggian dan {{ui:nameTag.noHoles}}, **+** dan **–**, dua hingga enam lapisan. Baris teratas ialah ikon itu sendiri.
- **{{ui:nameTag.flush}}** dan **{{ui:nameTag.flushDepth}}:** seperti pada tag nama: ikon dan bingkai tenggelam ke dalam lapisan bawah dan semua warna berakhir pada satu muka rata.
- **{{ui:tagBack.front}} | {{ui:tagBack.back}}:** seperti pada tag nama: teks di bahagian bawah, contohnya nombor telefon.
- **{{ui:nameTag.keyring}}:** seperti pada tag nama: lubang untuk gelang kunci menembusi setiap lapisan, dengan tab berhujung bulat pada lapisan bawah, melepasi ikon. {{ui:nameTag.keyringDiameter}} dan {{ui:nameTag.keyringSide}} memilih saiz dan kedudukannya; {{ui:nameTag.side.free}} memberikan tab tersendiri, seperti pada tag nama. Tab dihasilkan mengikut garis luar ikon, jadi pada ikon yang sangat bergerigi, semak tempat ia bertemu dengan plat. {{ui:nameTag.keyringAlong}} mengalihkan tab di sepanjang sisinya, seperti pada tag nama.
- **{{ui:iconTag.count}}:** berapa banyak tag yang anda mahu, 1 hingga 100. {{ui:iconTag.fill}} mengiranya berdasarkan plat pencetak yang dipilih dalam tetapan, untuk logo kecil memenuhi satu plat penuh. Butang di bawah menghasilkannya, berjarak 5 mm, disusun di tengah-tengah plat; yang pertama ialah tag itu sendiri.

SVG memerlukan garis luar yang tertutup; lukisan yang hanya terdiri daripada garis terbuka tidak boleh dijadikan tag. Jasad lakaran yang isiannya berupa garisan akan mengekalkannya: kawasan garisan itu menjadi ikon.

**Gambar (PNG atau JPG)** disurih menjadi garis luar, dan pratonton menunjukkan garis luar tersebut. Di bawah {{ui:iconTag.part}} anda memilih sama ada {{ui:iconTag.part.dark}} atau {{ui:iconTag.part.light}} menjadi ikon; pada mulanya ia ialah bahagian yang bukan latar belakang. Pada latar belakang lut sinar ada pilihan ketiga, {{ui:iconTag.part.whole}}: semua yang tidak lut sinar, tidak kira warnanya, sebagai satu bentuk padat tanpa garis di dalamnya. Jika gambar tiada bahagian lut sinar, pilihan ini berwarna kelabu. Piksel lut sinar tidak pernah tergolong dalam ikon. SVG yang tidak mengandungi apa-apa selain satu gambar, seperti cara Inkscape menyimpan bitmap yang diimport, disurih dengan cara yang sama. Garis luar mengikut piksel, jadi gambar yang kecil menghasilkan pinggir yang kasar: gambar berukuran beberapa ratus piksel atau lebih memberikan hasil terbaik. {{ui:iconTag.replace}} membuka tetingkap yang sama dengan gambar itu, jadi anda memilih bahagiannya di situ juga; SVG yang dilukis terus diletakkan pada tag.

## Kod QR

Kod QR menukar teks atau alamat web menjadi corak yang boleh dibaca oleh kamera telefon: pautan ke kedai anda pada papan tanda, nama Wi-Fi pada alas cawan, atau nombor telefon pada tag kunci.

Pilih {{ui:shape.qrCode}} dalam pustaka bentuk. Satu tetingkap terbuka; kursor sudah pun berada dalam medan teks:

- **{{ui:qrCode.text}}:** kandungan kod tersebut. Enter menghasilkan kod, Shift+Enter memulakan baris baharu. Di bawah medan anda boleh melihat berapa banyak ruang yang digunakan; aksara umlaut dan huruf khas lain mengambil dua bait. Apabila teks terlalu panjang, medan akan memaklumkannya.
- **{{ui:qrCode.errorCorrection}}:** L, M, Q, atau H. Tahap yang lebih tinggi masih boleh dibaca apabila sebahagian kod kotor atau tercalar (L kira-kira 7 %, M 15 %, Q 25 %, H 30 %), tetapi memerlukan lebih banyak modul untuk teks yang sama, jadi setiap modul menjadi lebih kecil. M dipilih pada mulanya.
- **{{ui:qrCode.style}}:** {{ui:qrCode.style.code}} menghasilkan kod sahaja, setinggi 4 mm. {{ui:qrCode.style.raised}} meletakkannya setinggi 1 mm di atas plat putih setebal 3 mm, sebagai himpunan dua warna, supaya cetakan pelbagai warna mencetak kod berwarna gelap dan plat berwarna cerah. {{ui:qrCode.style.engraved}} mengukir kod sedalam 1 mm ke dalam plat.
- **{{ui:qrCode.sizeBy}}:** taipkan {{ui:qrCode.sizeBy.width}} keseluruhan kod (40 mm pada mulanya) atau saiz satu modul; nilai yang satu lagi ditunjukkan di bawah. Modul di bawah 0.8 mm akan mendapat amaran. Itu ialah panduan asas untuk muncung 0.4 mm, bukan jaminan: pencetak, bahan, warna, dan telefon semuanya memainkan peranan.
- **{{ui:qrCode.quietZone}}:** pengimbas memerlukan pinggir kosong selebar empat modul di sekeliling kod. Pada plat, pinggir ini ialah sebahagian daripada plat; matikannya hanya jika plat diletakkan di atas permukaan cerah yang lebih besar. Kod sahaja tidak mempunyai pinggirnya sendiri: biarkan ruang di sekelilingnya kosong.
- **Ketinggian:** ketinggian kod, atau pada plat iaitu ketinggian kod atau kedalaman ukiran, dan ketebalan plat.

![Tetingkap Kod QR: alamat yang ditaip, kod siap di bawahnya dan tahap pembetulan ralat.](shot:qr-code)

Untuk kod Wi-Fi yang membolehkan tetamu menyertai rangkaian dengan satu imbasan, taip rangkaian dalam {{ui:qrCode.text}} begini: `WIFI:T:WPA;S:name;P:password;;`, dengan nama rangkaian selepas S: dan kata laluannya selepas P:. WPA juga merangkumi WPA2 dan WPA3; untuk rangkaian terbuka tulis `T:nopass` dan tinggalkan bahagian P:. Jika nama atau kata laluan mengandungi `\`, `;`, `,`, `:` atau `"`, letakkan garis miring terbalik di hadapan aksara itu.

Pratonton menunjukkan kod sebagaimana ia akan dibina. {{ui:qrCode.ok}} meletakkannya di tengah-tengah plat.

Kod ini ialah jasad seperti jasad lain: alihkannya, putarkannya, skalakannya (kekalkan lebar dan kedalaman sama, jika tidak kod akan diregangkan), kumpulkannya, atau jadikannya lubang dan kumpulkannya ke dalam bahagian anda sendiri untuk mengukirnya di situ. Menskalakannya akan menskalakan keseluruhan kod; setiap modul kekal berbentuk segi empat sama.

Kad {{ui:qrCode.title}} di bahagian atas tetapannya menyimpan teks tersebut. Ubahnya dan klik {{ui:qrCode.regenerate}}: kod dibina semula di tempat ia berada dan selebar saiznya sekarang. Pembetulan ralat, zon senyap, dan binaan kekal seperti yang telah dipilih; untuk pilihan lain, buat kod baharu daripada pustaka.

Imbas kod dengan telefon anda sebelum anda mencetaknya, dan sekali lagi selepas mencetak. Warna gelap di atas cerah paling mudah dibaca; kod cerah di atas plat gelap tidak dapat dibaca oleh setiap telefon.

## Huruf berlampu

{{ui:shape.lightLetters}} membuat bahagian untuk papan tanda berlampu: nama kedai, OPEN untuk kafe, atau nama anak di atas katilnya. Setiap huruf menjadi perumah yang berongga dengan ruang untuk jalur LED, dan penutup berwarna cerah yang dipasang di bahagian depannya.

Pilih {{ui:shape.lightLetters}} dalam pustaka bentuk, taip perkataan anda di bawah {{ui:lightLetters.text}} dan pilih fon. Fon anda sendiri juga boleh digunakan, dan Enter memulakan baris baharu. Gambar menunjukkan papan tanda ketika menyala: titik-titik itu ialah LED, kabel melalui bukaan antara huruf, dan lejang yang terlalu sempit untuk jalur LED anda bertukar merah. Nota di bawahnya menyenaraikan huruf-huruf ini dan memberitahu setinggi mana huruf perlu dibuat supaya jalur LED muat di semua tempat.

![Tetingkap huruf berlampu: perkataan yang ditaip, dan gambar papan tanda yang menyala dengan laluan jalur LED-nya.](shot:light-letters)

Selain teks, anda boleh menggunakan {{ui:lightLetters.source.outline}}: pilih dahulu jasad yang rata, seperti bentuk hati, lakaran atau logo yang diimport, dan klik {{ui:lightLetters.useSelection}}, atau pilih fail SVG.

- **{{ui:lightLetters.depth}}:** LED kelihatan sebagai titik-titik jika terlalu dekat dengan penutup. Panduan mudahnya, jarak penutup dari LED hendaklah sekurang-kurangnya sama dengan jarak antara LED: kira-kira 17 mm untuk 60 LED semeter, 8 mm untuk 120. Titik pada jalur COB tidak kelihatan, jadi jalur itu boleh lebih dekat. Nota di bawah gambar mengiranya untuk papan tanda anda.
- **{{ui:lightLetters.section.cover}}:** pilih {{ui:lightLetters.cover.on}} supaya tepinya turut bercahaya, atau {{ui:lightLetters.cover.in}} supaya penutup rata dengan tepi dinding, dengan sempadan gelap di sekelilingnya. Cetak penutup dengan filamen putih atau lut cahaya, setebal 1 hingga 2 mm. {{ui:lightLetters.cover.fused}} sesuai untuk pencetak berbilang warna: penutup dan dinding menjadi satu bahagian, dan panel belakang bersama jalur LED ditekan masuk dari belakang.
- **{{ui:lightLetters.clearance}}** dan **{{ui:lightLetters.grip}}:** kelegaan bermula daripada nilai kelonggaran pencetak anda sebaik sahaja anda mengukurnya dengan [ujian padanan](chapter:printing). Rusuk kecil pada penutup menahannya tanpa gam. Cetak satu huruf dahulu: jika penutup terlalu ketat, tambah kelegaan; jika longgar, tambah cengkaman.
- **{{ui:lightLetters.section.strip}}:** pilih lebarnya; kebanyakannya selebar 8 atau 10 mm. Jika diletakkan rata, cahayanya menghala terus ke penutup, tetapi jalur LED biasa tidak boleh dibengkokkan ke sisi, jadi potong pada tandanya di setiap lengkungan. Dengan {{ui:lightLetters.stripPlace.wall}}, jalur LED mengikut semua lengkungan dan muat dalam huruf yang lebih nipis. Alur atau rel rendah boleh menunjukkan tempatnya. Dalam bentuk yang lebar seperti hati, jalur ini disusun dalam beberapa baris.
- **{{ui:lightLetters.section.mounting}}:** lubang untuk kabel pada huruf pertama atau pada setiap huruf, bukaan antara huruf, serta lubang skru atau lubang kunci pada panel belakang. {{ui:lightLetters.base}} mencantumkan huruf dengan palang di belakangnya, dengan plat yang mengikut kontur huruf atau dengan plat segi empat tepat; tanpanya, setiap huruf ialah jasad tersendiri, sesuai untuk papan tanda yang lebih besar daripada tapak cetak.
- **Tempat pilihan anda sendiri:** titik biru dalam gambar ialah lubang kabel dan lubang pemasangan. Seret satu titik ke tempat yang anda mahukan, atau pilih titik itu dan gunakan kekunci anak panah. Lubang kabel yang diseret ke dinding akan menembusi dinding itu, jadi kabel boleh keluar di sisi atau di bawah. {{ui:lightLetters.addCable}} dan {{ui:lightLetters.addMount}} menambah satu lubang, klik dua kali membuangnya, dan {{ui:lightLetters.placesReset}} menyerahkan semula pilihan tempat kepada program.
- **{{ui:lightLetters.section.stand}}:** untuk papan tanda yang berdiri di atas rak atau kaunter. {{ui:lightLetters.stand.each}} membolehkan anda menyusun huruf dengan bebas, {{ui:lightLetters.stand.linked}} saling mengunci dengan dovetail di sisinya, dan {{ui:lightLetters.stand.whole}} menampung seluruh perkataan. Huruf diluncurkan masuk dari belakang pada dovetail yang menggunakan kelegaan yang sama seperti penutup. Tapak ini berongga: kabel turun melalui kaki huruf dan keluar melalui takuk pada tepi bawah. Dengan {{ui:lightLetters.standScrews}}, tapak mendapat lubang untuk dipasang pada papan. Gambar kecil menunjukkannya dari atas, dan di situ juga anda boleh menyeret titiknya.
- **{{ui:lightLetters.layout}}:** {{ui:lightLetters.layout.print}} meletakkan setiap bahagian secara rata, sedia untuk slicer. {{ui:lightLetters.layout.assembled}} menunjukkan papan tanda yang sudah siap.

{{ui:lightLetters.ok}} membina bahagian-bahagian itu sebagai jasad CAD tepat dalam satu himpunan. Dalam fail 3MF atau STEP, semuanya jasad yang berasingan, perumah berwarna gelap dan penutup berwarna cerah. Papan tanda menyimpan tetapannya: {{ui:lightLetters.edit}} dalam sifatnya membuka semula tetingkap itu dan membuat papan tanda semula di tempatnya.

Beberapa petua untuk memasangnya: perumah gelap atau hitam menahan cahaya di dalam, dan jalur LED putih di bawah penutup putih paling terang. Pasang jalur LED sebelum anda menekan penutup, dan cuba nyalakannya dahulu. Gunakan jalur LED voltan rendah sahaja (5, 12 atau 24 V) dengan bekalan kuasa yang sesuai, dan jangan sekali-kali menyambungkan elektrik rumah terus ke dalam perumah bercetak. PLA melembut pada kira-kira 55 °C; untuk jalur LED yang terang, tingkap kedai yang panas atau di luar rumah, PETG atau ASA ialah pilihan yang lebih baik.

## Pemegang tiub LED

{{ui:shape.tubeHolder}} membuka tetingkap yang sama untuk papan tanda tanpa penutup: saluran terbuka tempat tiub LED ditekan masuk, jenis silikon lentur yang dijual sebagai neon flex. Di {{ui:lightLetters.form}} anda bertukar antara kedua-duanya, jadi setiap perkataan boleh dibuat dengan dua cara.

Gunakan jasad rata, SVG atau teks. Garisan yang tidak tertutup pun boleh: SVG tanpa isian, atau lakaran dengan {{ui:sketch.strokeOn}} dihidupkan. {{ui:lightLetters.way}} menentukan sama ada saluran mengikut tepi bentuk atau tengah garisannya.

- **{{ui:lightLetters.tubeSize}}** dan **{{ui:lightLetters.proud}}:** tiub setinggi 12 mm yang terkeluar 4 mm duduk sedalam 8 mm dalam salurannya.
- **{{ui:lightLetters.bend}}** dan **{{ui:lightLetters.corners}}:** tiub yang dilentur terlalu rapat akan terlipat dan gelap di situ. Saluran dibulatkan untuknya, atau tiub dipotong di sudut. Di tempat yang kedua-duanya tidak membantu, gambar berwarna merah dan nota di bawahnya menyatakan saiz yang membolehkan tiub muat.
- **{{ui:lightLetters.endRoom}}** dan **{{ui:lightLetters.cutStep}}:** tetingkap menyenaraikan kepingan yang perlu dipotong, huruf demi huruf. Tiub tidak bercabang: di tempat garisan bertemu, satu kepingan terus dan yang satu lagi berakhir di sebelahnya.
- **{{ui:lightLetters.tubeClearance}}** dan **{{ui:lightLetters.grip}}:** cetak kepingan pendek dahulu dan cuba dengan tiub anda; ada perbezaan beberapa persepuluh milimeter.

Setiap kepingan memerlukan wayarnya sendiri. Wayar keluar melalui lubang di hujungnya dan disambung di belakang papan tanda. Beli tiub dahulu: keterangannya menyatakan saiz, jejari lenturan dan tempat ia boleh dipotong.

## Teks pada lengkok bulatan

Adakah tulisan tidak sepatutnya berjalan lurus tetapi mengikut pinggir syiling, penutup, atau cincin? Untuk itu terdapat tetapan {{ui:prop.textCurved}}.

![Teks mengikut bulatan. Semua huruf berdiri pada satu garisan yang sama.](shot:curved-text)

Sebaik sahaja anda menghidupkannya, teks akan berjalan di sepanjang bulatan. Semua huruf berdiri pada garis dasar yang sama, sama sekata seperti teks biasa. Terdapat lima tetapan:

- **{{ui:prop.textRadius}}** (5 hingga 5000 mm): Jejari bulatan tempat garis dasar huruf berjalan. Huruf kekal di tempatnya; hanya lengkungannya yang berubah. Peluncur mencapai 500 mm; taip nilai yang lebih besar ke dalam medan.
- **{{ui:prop.textLetterWidth}}** (25 hingga 400 %): Lebar setiap huruf dilukis, dalam peratus daripada lebarnya sendiri. Di bawah 100 huruf menjadi lebih sempit, di atasnya lebih lebar; ketinggiannya kekal, dan lengkok yang diambilnya membesar atau mengecil bersamanya. Contohnya untuk tulisan yang tinggi dan sempit pada syiling. Pada teks lurus, {{ui:prop.textStretch}} melakukan perkara ini dengan bingkai.
- **{{ui:prop.textFullCircle}}:** Menutup bulatan: huruf diagihkan secara sekata di seluruh lilitan, jadi jurang antara huruf terakhir dan huruf pertama adalah sama seperti antara huruf yang lain. Untuk gelang tarikh ("1 2 3 … 31"), dail, atau skala. Jika teks mempunyai ruang jarak, satu ruang jarak juga terletak pada sambungan tersebut. Sambungan terletak bertentangan dengan bahagian tengah teks; putarkan teks untuk mengalihkannya. Huruf mengekalkan saiznya, hanya teks yang terlalu panjang untuk bulatan akan menjadi lebih kecil. Tanpanya, teks mengambil paling banyak 84 % daripada bulatan. Tidak tersedia untuk {{ui:prop.textVertical}}.
- **{{ui:prop.textInward}}:** Mengalihkan teks dari bahagian atas bulatan ke bahagian bawahnya. Huruf kemudian menghalakan bahagian atasnya ke arah pusat.
- **{{ui:prop.textFlipped}}:** Membalikkan huruf sahaja supaya anda boleh membacanya dari sebelah yang lain. Teks kekal di tempatnya pada bulatan.

Selagi teks dipilih, bulatan biru nipis menunjukkan bulatan yang diikuti garis dasar, dengan tanda silang kecil di tengahnya. Ia membantu memusatkan teks pada objek bulat dan mencari jejari yang sesuai. Ia mengikut jejari dan hanyalah bantuan mata, tidak pernah menjadi sebahagian daripada model.

**Kotak sempadan mengikut huruf.** Saiz dan titik tengahnya ialah saiz dan titik tengah tulisan tersebut, jadi ukuran, pemegang, penjajaran, dan semakan terhadap isi padu binaan pencetak semuanya merujuk kepada apa yang dicetak. Teks yang menutup bulatannya ({{ui:prop.textFullCircle}}) mengekalkan pusat bulatan sebagai titik tengahnya: apabila dipusatkan dengan silinder atau gelang, ia duduk sepusat di atasnya. Apabila anda menarik pemegang, jejari dan saiz huruf membesar bersama-sama, supaya tulisan tidak terherot. Teks melengkung daripada reka bentuk yang disimpan lebih awal dibuka dengan kotak ini; hurufnya kekal di tempat asalnya. Mana-mana teks melengkung lain mengelilingi cakera atau gelang dengan {{ui:inspector.textCentreOnCircle}} dalam tetapannya: letakkan teks di atas jasad, kliknya, dan teks bergerak supaya bulatannya berpusat pada jasad itu.

> **Petua:** Di bahagian atas bulatan, huruf berdiri di luar garis dasar; dengan {{ui:prop.textInward}} ia berdiri di dalam, bahagian atas huruf menghadap ke pusat. Agar tulisan muat pada cakera, jejari ditambah saiz huruf hendaklah lebih kecil daripada jejari cakera.

## Teks pada lengkung sendiri

Adakah tulisan perlu mengikut ombak atau garis luar sesuatu bahagian, bukannya bulatan? Hidupkan {{ui:prop.textPath}} dalam tetapan teks. Pada mulanya teks mengikut ombak yang lembut. Klik {{ui:inspector.editTextPath}}, atau dwiklik teks, dan garisan dibuka dalam paparan lakaran dengan jasad lain di sekelilingnya. Lukis mengikut kehendak anda, dengan garis lurus, lengkok atau lengkung, kemudian selesaikan lakaran.

![Teks yang mengikut garisan beralunnya sendiri, dilihat dari atas, dengan suis Pada lengkung sendiri dihidupkan dalam tetapan.](shot:text-path)

- Ia mesti satu garisan sahaja, terbuka atau tertutup.
- Teks berada di tengah garisan dan dibaca dari kiri ke kanan. Pada garisan tertutup, teks bergerak ikut arah jam di bahagian luar, dengan bahagian tengahnya di atas.
- **{{ui:prop.textPathUpright}}:** Huruf kekal tegak dan tidak condong mengikut garisan.
- **{{ui:prop.textPathOtherSide}}:** Meletakkan teks di sebelah lain garisan; teks kemudian bergerak ke arah bertentangan.
- Teks yang terlalu panjang untuk garisan mendapat huruf yang lebih kecil. Pada selekoh tajam, huruf boleh bersentuhan atau bertindih; selekoh yang lebih luas atau lebih banyak {{ui:prop.textSpacing}} membantu.

Garisan kekal di tempatnya apabila anda menukar perkataan atau saiz huruf. Ia hanya kelihatan semasa teks dipilih dan tidak pernah menjadi sebahagian daripada model.

## Braille

{{ui:shape.braille}} menukar teks kepada kubah braille Inggeris timbul mengikut piawaian ISO 17049. Pilih {{ui:braille.grade1}} (lalai, huruf demi huruf) atau {{ui:braille.grade2}} (singkatan UEB Inggeris, dimuatkan apabila diperlukan) dalam {{ui:braille.grade}}. Taip satu atau lebih baris dalam {{ui:braille.text}}; tanda huruf besar, tanda nombor, tanda huruf selepas digit dan tanda baca ditambah secara automatik. Anda juga boleh menampal aksara braille Unicode 6-titik (`U+2800`–`U+283F`, dengan `U+2800` sebagai sel kosong) secara terus dalam setiap pilihan, bersendirian atau bercampur dengan teks biasa. Corak 8-titik (`U+2840`–`U+28FF`) dan aksara lain yang tidak disokong ditinggalkan dan disenaraikan di bawah medan. Teks yang sudah pun braille dalam bentuk ASCII (BRF), seperti yang ditulis oleh atur cara transkripsi atau fon braille, dimasukkan dengan {{ui:braille.gradeAscii}}: setiap aksara menjadi satu sel dan tiada apa-apa diterjemahkan.

![Plat braille: teks menjadi titik pada plat asas, dengan teks, gred dan plat asas dalam tetapan.](shot:braille)

Tetapan lalai mengikut piawaian ISO 17049: 1.5 mm {{ui:braille.dotDiameter}}, 0.5 mm {{ui:braille.dotHeight}}, 2.5 mm {{ui:braille.dotSpacing}}, 6.0 mm {{ui:braille.cellSpacing}} dan 10.0 mm {{ui:braille.lineSpacing}}. Nilai di luar julat ISO 17049 memaparkan petunjuk ringkas tanpa menyekat, dan {{ui:braille.resetIso}} menetapkan semula kelima-limanya kepada piawaian.

Dengan {{ui:braille.plate}} hidup (lalai), titik berdiri di atas plat rata (tebal 2 mm, jidar 3 mm) untuk diletakkan pada model sebagai langkah terakhir. Matikan {{ui:braille.plate}} untuk titik sahaja di atas satah kerja agar bersatu dengan permukaan yang disentuh.

Untuk melindungi piawaian braille, pemegang saiz tidak pernah meregangkan titik: apabila {{ui:braille.plate}} hidup, menyeret atau menaip lebar atau kedalaman hanya mengubah plat sepanjang paksi itu (tidak pernah lebih kecil daripada grid titik, dengan titik kekal di tengah) dan pemegang ketinggian hanya mengubah {{ui:braille.plateThickness}}. Mengedit {{ui:braille.text}} mengekalkan saiz plat tersuai selagi titik muat dan meluaskannya jika perlu; menukar {{ui:braille.margin}} kembali kepada sempadan sekata pada keempat-empat sisi. Apabila {{ui:braille.plate}} mati, tiada pemegang saiz dipaparkan. Sehingga 1200 titik, jasad ini ialah pepejal CAD tepat dengan kubah sfera, jadi eksport STEP dan alat tepi berfungsi terus padanya.

> **Petua:** Cetak dengan muncung 0.4 mm dan letakkan plat rata di atas tapak cetak dengan titik menghala ke atas untuk menghasilkan kubah yang paling licin dan jelas disentuh.
