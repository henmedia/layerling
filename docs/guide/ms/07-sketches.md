---
title: "Lakaran: daripada garis luar kepada jasad"
summary: Lukis garis luar rata, bulatkan atau serongkan bucunya dan tarik atau putarkannya menjadi jasad.
---

Tidak semuanya boleh digabungkan daripada bentuk asas. Bagi bahagian yang mempunyai kontur tersendiri, seperti pendakap, profil gigi atau pasu, anda lukis **garis luar** terlebih dahulu dan kemudian jadikan jasad daripadanya. Itulah kegunaan mod lakaran.

## Memulakan lakaran

Di bahagian atas, tukar daripada {{ui:editor.modeGeometry}} kepada {{ui:editor.modeSketch}}. Dalam kumpulan {{ui:sketch.group.create}} pada reben, tiga butang berdiri sebelah-menyebelah untuk menentukan rupa garis luar itu nanti:

- **{{ui:sketch.extrude}}:** Garis luar ditarik ke atas, seperti pemotong biskut.
- **{{ui:sketch.revolve}}:** Garis luar diputarkan mengelilingi paksi, seperti pada mesin larik. Itu menghasilkan pasu, cawan, kon dan segala yang bulat.
- **{{ui:sketch.sweep}}:** Garis luar ditarik sepanjang laluan: saluran kabel yang membelok di selekoh, konduit, gelang mengelilingi sesuatu bentuk. Lihat Menyapu sepanjang laluan di bawah.

Editor kemudian memaparkan helaian dengan grid. Itulah permukaan lukisan anda.

Lakaran terletak pada satah kerja. Untuk melukis pada muka sesuatu jasad, misalnya bagi garis luar yang patut bermula lebih tinggi, letakkan dahulu satah kerja pada muka itu dengan [[W]] (lihat [Paparan dan satah kerja](chapter:view-and-workplane)), kemudian mulakan lakaran.

## Melukis

Reben dalam mod lakaran dibahagikan kepada beberapa bahagian. Di bawah, setiap alat mempunyai kadnya sendiri: apa yang anda lakukan, satu langkah bagi setiap baris, dan selepas anak panah, apa yang berlaku seterusnya. Kekunci di sebelah kanan kad memilih alat tersebut.

### Alat lukisan

::: icon=line {{ui:sketch.line}} | [[1]]
= Melukis garis lurus dari titik ke titik.
Klik titik satu demi satu.
Tahan [[Shift]] untuk menjajarkan garis baharu dalam langkah 15°, termasuk mendatar dan menegak.
Ketikan pada [[X]] atau [[Y]] pula mengekalkan garisan tepat mendatar atau menegak sehingga anda mengklik; garisan putus-putus dan nota di bahagian atas menunjukkannya, dan kekunci yang sama sekali lagi melepaskannya.
Roda tetikus mengezum semasa anda melukis. Tahan [[Z]] semasa memutarnya untuk menjadikan garisan sedikit lebih panjang atau pendek sebaliknya: 0.01 mm setiap takuk, 0.1 mm jika [[Shift]] ditahan juga.
=> Panjang dan sudut garis baharu ditunjukkan pada penunjuk.
Untuk menaip panjang yang dikehendaki, lihat [Garis mengikut nombor](#lines-by-numbers).
> Titik yang anda klik mendarat pada grid jajar yang ditetapkan di bawah {{ui:inspector.snapGrid}}, kecuali jika ia melekap pada bucu atau titik tengah yang berdekatan. Apabila [[Shift]] ditahan, langkah 15° diutamakan: panjangnya masih mengikut langkah grid, tetapi hujungnya boleh berada di antara garis grid.
:::

::: icon=arc {{ui:sketch.arc}} | [[2]]
= Melukis lengkok bulatan melalui tiga titik.
Klik kedua-dua hujung lengkok.
Klik titik ketiga yang dilalui lengkok.
=> Sebelum klik ketiga itu, pratonton mengikut penunjuk; selepasnya, mesej menyatakan jejarinya.
=> Hujung yang diklik pada titik sedia ada menyambung dengannya, jadi lengkok boleh menutup garis luar.
[[Esc]] menggugurkan titik yang telah diklik; [[Esc]] kedua kembali ke {{ui:sketch.select}}.
> Setelah dilukis, lengkok ialah geometri biasa yang terdiri daripada titik dan lengkung: alih, potong atau padamkannya seperti garis lain.
:::

::: icon=bezier {{ui:sketch.bezier}} | [[3]]
= Melukis lengkung Bézier dengan pemegang yang anda seret pada setiap titik.
Klik satu titik dan seret ke arah garis patut diteruskan, seperti alat pen dalam Illustrator atau Inkscape.
=> Lebih jauh anda menyeret, lebih banyak ia melengkung.
=> Bahagian ke titik baharu ikut melengkung semasa anda menyeret, jadi anda nampak hasilnya.
=> Selepas anda melepaskannya, garis putus-putus ke penunjuk turut melengkung: ia menunjukkan bahagian seterusnya sebagaimana satu klik akan melukisnya.
> Berasal daripada Tinkercad dan hanya mahu mengklik titik? Gunakan {{ui:sketch.smooth}}.
> Bahagian pertama hanya melengkung pada permulaannya jika anda turut menyeret pada titik pertama. Jika hanya diklik, garis keluar lurus dari titik itu; untuk melengkungkannya kemudian, pilih titik itu dengan {{ui:sketch.select}} dan seret pemegangnya.
> Titik yang hanya anda klik tidak menarik apa-apa: di antara dua titik yang diklik, garis kekal lurus seperti dalam Tinkercad. Pemegangnya masih ditunjukkan, jadi anda boleh melengkungkannya kemudian.
> Apabila {{ui:sketch.bezierSplit}} ([[8]]) dihidupkan dalam kumpulan lukisan, titik Bézier baharu yang diseret terus mendapat pemegang terpisah: semasa menyeret kedua-duanya masih keluar secara simetri, kemudian setiap sisi dilaraskan sendiri, dan layerling mengingati suis ini.
:::

::: icon=smooth {{ui:sketch.smooth}} | [[4]]
= Melukis lengkung lancar melalui titik yang anda klik.
Klik titik satu demi satu.
=> Ia membentangkan laluan yang mengalir lancar melalui titik yang anda klik.
> Pada kedua-dua hujung garis terbuka, lengkung menuju lurus ke titik seterusnya, jadi bahagian pertama dan terakhir kurang melengkung berbanding yang lain. Untuk melengkungkan satu bahagian lagi, pilih titik hujungnya dengan {{ui:sketch.select}} dan seret pemegangnya. Dalam garis luar tertutup, setiap titik melengkung dengan sama.
:::

::: Menutup atau menamatkan garis
Untuk menutup garis luar, klik titik pertama semula di penghujungnya.
Untuk menamatkan rantaian garis tanpa menutup garis luar, klik kanan tanpa menggerakkan penunjuk, atau klik dua kali pada titik terakhir.
[[Esc]] juga menamatkan rantaian, dan alat kekal aktif untuk garis seterusnya; [[Esc]] kedua kembali ke {{ui:sketch.select}}.
Jika anda bertukar kepada {{ui:sketch.line}}, {{ui:sketch.bezier}} atau {{ui:sketch.smooth}} di pertengahan rantaian, garis bersambung dari titik terakhirnya.
=> Jasad hanya terhasil daripada garis luar yang **tertutup**.
:::

::: icon=freehand {{ui:sketch.freehand}} | [[5]]
= Melukis garisan bebas yang bertukar menjadi titik dan lengkung boleh sunting.
Lukis dengan pen, jari atau tetikus, seperti di atas kertas.
=> Apabila anda mengangkatnya, garis menjadi titik biasa: bucu di tempat ia membelok tajam, titik licin di antaranya, hanya sebanyak yang diperlukan oleh bentuk itu, supaya setiap satunya boleh diseret selepas itu.
Zum masuk untuk perincian halus: lebih dekat anda melihat, lebih rapat garis mengikut tangan anda.
=> Garis yang berakhir di tempat ia bermula menutup menjadi garis luar yang boleh menjadi jasad; garis yang terbuka kekal sebagai garis, untuk {{ui:sketch.stroke}} atau sebagai laluan untuk disapu.
Mulakan pada garis atau pada gambar templat untuk menekap gambar dengan tangan.
Mulakan atau tamatkan coretan pada hujung terbuka untuk menyambung garis itu, supaya sesuatu bentuk boleh dilukis dalam beberapa coretan.
> Coretan tidak mengikut grid jajar supaya ia mengikut tangan anda. Titik yang anda seret selepas itu akan menjajar kepadanya, melainkan {{ui:inspector.snapGrid}} dimatikan.
:::

> Selagi tiada garis sedang dilukis, [[1]] hingga [[5]] memilih alat lukisan dan [[6]] hingga [[8]] menghidupkan dan mematikan {{ui:sketch.construction}}, {{ui:sketch.fromMiddle}} serta {{ui:sketch.bezierSplit}}; semasa garis sedang dilukis, digit menaip panjangnya (lihat di bawah). Dengan {{ui:sketch.select}} dan garis atau titik dipilih, [[1]] hingga [[3]] menukarnya pula: [[1]] menjadikan garis lurus dan titik sebagai bucu, [[2]] menukar garis menjadi lengkung dan [[3]] menjadikan titik licin. [[8]] memisahkan pemegang titik licin yang dipilih. Apabila tiada apa-apa dipilih, ia memilih alat seperti sebelumnya.

> Semasa garisan, lengkung atau lengkok sedang dilukis, kekunci anak panah menggerakkan titik seterusnya satu langkah grid ([[Shift]] untuk langkah lebih besar, [[Alt]] untuk langkah halus), dengan garis pratonton, panjang dan sudut seperti biasa; [[Enter]] meletakkan titik di situ, dan menggerakkan tetikus semula menyerahkan kawalan kembali kepada penuding.

### Bentuk

::: {{ui:sketch.addShape}}
= Meletakkan garis luar siap seperti segi empat, bulatan, poligon atau bintang.
Pilih garis luar siap guna: {{ui:sketch.rectangle}}, {{ui:sketch.circle}}, {{ui:sketch.ellipse}}, {{ui:sketch.halfCircle}}, {{ui:sketch.pieSlice}}, {{ui:sketch.boltCircle}} (cakera berlubang), {{ui:sketch.triangle}}, {{ui:sketch.hexagon}}, {{ui:sketch.polygon}} atau {{ui:sketch.star}}.
Kliknya untuk membawanya bersama penuding lalu klik tempat yang anda mahu (jika {{ui:workspace.cruise}} dimatikan, ia diletakkan di titik asal lakaran; [[Esc]] membatalkan), atau seretnya dari menu ke tempat yang anda mahu. Bentuk baharu kekal dipilih serta-merta.
Di bahagian bawah menu, {{ui:sketch.polygonSides}} menetapkan bilangan sisi poligon dan bucu bintang, manakala {{ui:sketch.starInner}} menetapkan sejauh mana lembah bintang masuk ke arah tengah (10 hingga 90 peratus daripada jejari luar).
=> Kedua-duanya terpakai pada bentuk seterusnya yang anda tambah.
=> Seperti setiap bentuk lakaran, kesemuanya merupakan titik bucu biasa selepas itu, jadi anda boleh mengalih, membulatkan atau menyerongkannya satu demi satu.
> Segi empat tepat bermula dengan lebar dan kedalaman yang ditetapkan untuk kotak di bawah {{ui:workspace.shapeDefaults}} dalam tetapan, bulatan dan elips pula dengan lebar silinder di situ; tanpa tetapan lalai anda sendiri, dan bagi bentuk lain, ia bermula dengan saiz 20 mm.
:::

::: {{ui:sketch.importSvg}}
= Mengimport fail SVG sebagai garis dan lengkung lakaran pada saiz sebenarnya.
Bawa fail SVG terus ke dalam lakaran sebagai garis dan lengkung Bézier daripada kumpulan {{ui:sketch.group.draw}} — garis luar tertutup dan garisan terbuka kedua-duanya disokong, mengikut saiz dalam fail. Jika fail menyatakan saiz halamannya dalam milimeter, sentimeter, inci atau mata (`width="14.9906mm"`), seperti eksport daripada CorelDRAW, Illustrator atau Inkscape, itulah saiz yang anda dapat, walau sehalus mana pun grid koordinat fail itu sendiri; fail tanpa saiz sedemikian dibaca dengan satu unit sebagai satu milimeter.
Pilih {{ui:sketch.importSvgConstruction}} untuk mengimport semua garis sebagai garis binaan dalam satu langkah, sedia digunakan sebagai laluan sapuan.
=> Garis yang diimport kekal dipilih supaya anda boleh mengalih, menskala atau meletakkannya serta-merta, dan [[Ctrl]]+[[Z]] membatalkan keseluruhan import dalam satu langkah.
:::

::: Garis luar yang bertindih
Tolak dua garis luar tertutup bertindih antara satu sama lain.
=> Kedua-duanya kekal sebagai dua jasad, yang bercantum dalam editor 3D; pertindihan itu bukan lubang.
=> Mengalih tidak menyambungkan garis di tempat ia bersilang, jadi anda boleh menarik bentuk-bentuk itu berasingan semula.
Sebaliknya, lukis satu garis merentasi garis lain, dan layerling akan meletakkan titik pada setiap persilangan.
> Lubang hanya terhasil daripada garis luar yang terletak sepenuhnya di dalam garis luar yang lain.
:::

### Pilih dan ubah

::: icon=select {{ui:sketch.select}}
= Memilih, mengalih, mengubah saiz dan memutar titik, garis dan garis luar.
Klik titik atau garis dan seretnya untuk mengalihkannya.
Klik di dalam garis luar tertutup untuk memilih keseluruhan garis luar; di dalam lubang ia memilih lubang itu.
=> Anda boleh menyeret atau mengubah saiznya serta-merta.
Tahan [[Shift]] dan klik untuk menambah titik, garis atau garis luar tertutup ke dalam pilihan atau mengeluarkannya semula, supaya anda boleh mengalihkan beberapa item bersama.
Seret kotak merentasi ruang kosong untuk memilih semua yang berada di dalamnya; tahan [[Shift]] semasa menyeret untuk menambah ke pilihan.
Seret garis untuk mengalihkannya mengikut kedua-dua hujungnya, atau keseluruhan pilihan jika ia sebahagian daripadanya.
Kekunci anak panah menggerakkan pilihan sebanyak satu langkah grid, manakala [[Shift]] bersamanya menggerakkannya dengan langkah yang lebih besar.
Tahan [[Shift]] semasa anda menyeret untuk mengekalkan pergerakan pada satu paksi.
Ketik [[X]] atau [[Y]] semasa anda menyeret untuk mengekalkan gerakan pada paksi itu sehingga anda melepaskan; kekunci yang sama sekali lagi membebaskannya.
Putar roda tetikus semasa menyeret untuk membawanya satu langkah lagi ke arah seretan; apa yang ditambah oleh roda kekal sehingga anda melepaskannya.
:::

::: Bingkai di sekeliling pilihan
Seret pemegang bucu untuk menukar lebar dan tinggi bersama-sama; tahan [[Shift]] untuk mengekalkan nisbah dan [[Alt]] untuk mengubah saiz mengelilingi pusat (boleh digabungkan dengan [[Shift]]).
Seret pemegang sisi untuk menukar satu arah sahaja (dengan [[Alt]], secara simetri mengelilingi pusat).
Klik pil lebar atau tinggi untuk menaip saiz baharu, juga sebagai hasil tambah ("60+12.5") atau dalam peratus ("150%").
Seret anak panah melengkung di luar bucu untuk memutar keseluruhan pilihan mengelilingi titik tengahnya.
=> Angka di atas penunjuk menunjukkan sudut; apabila [[Shift]] ditahan, ia bergerak dalam langkah 15°.
=> Semasa anda memutar, satu gelang muncul: dengan penunjuk di dalamnya, putaran menjajar kepada 22.5°; di luarnya, ia bergerak dalam darjah penuh, tanpa mengira grid.
[[R]] memutarkan keseluruhan garis luar tertutup sebanyak 45° pada setiap tekanan.
Putar roda tetikus semasa memegang pemegang untuk menjadikan pilihan satu langkah lebih besar atau kecil, atau memutarnya satu langkah lagi. Semasa memutar, satu takuk ialah 0.1°, atau 0.01° dengan [[Ctrl]], jadi pecahan darjah juga boleh dicapai.
:::

::: Bar di atas lakaran
{{ui:sketch.keepProportions}} mengekalkan nisbah tanpa [[Shift]]: bucu dan sisi kemudian meregang kedua-dua arah secara sama, dan lebar atau tinggi yang ditaip turut mengubah satu lagi.
=> layerling mengingati suis tersebut.
Medan X dan Y menunjukkan di mana titik tengah pilihan berada, dalam unit ruang kerja, dari titik asal lakaran. Taip satu nilai untuk mengalihkannya ke situ, misalnya untuk lubang yang tepat 12 mm dari tengah. Y mengira ke atas, seperti dalam editor 3D.
Apabila dua atau lebih garis luar dipilih, bar menjajarkannya: kiri, tengah atau kanan, dan atas, tengah atau bawah, pada bingkai di sekeliling kesemuanya.
=> Setiap garis luar bergerak secara keseluruhan dan mengekalkan bentuknya; apabila dijajarkan di tengah kedua-dua arah, dua bulatan menjadi satu gelang.
:::

::: Mengunci garis luar | [[Ctrl]]+[[L]]
Klik {{ui:sketch.lockOutline}} pada bar untuk mengunci garis luar yang dipilih, seperti jasad terkunci dalam editor 3D.
=> Ia tidak lagi boleh dialih, diubah saiz, diputar atau diubah. Garisnya menjadi lebih pudar, titiknya menjadi kelabu, dan pemegang bingkai menjadi kelabu serta tidak lagi bertindak balas.
=> Garis masih boleh bermula pada bucunya.
=> Apabila garis luar dijajarkan, garis luar yang dikunci kekal di tempatnya dan yang lain sejajar padanya.
Untuk membebaskannya, klik mangga kunci di bucunya semasa ia dipilih, atau klik {{ui:sketch.unlockOutline}}.
:::

::: icon=refine {{ui:sketch.refine}}
= Menambah titik pada garis atau membuang titik sambil mengekalkan garis luar tertutup.
Klik satu bahagian untuk menambah titik.
=> Alat ini kekal dipilih, jadi anda boleh menambah beberapa titik satu demi satu.
Dengan {{ui:sketch.select}}, klik dua kali pada garis turut menambah titik di situ.
Klik titik untuk membuangnya.
=> layerling menyambungkan dua titik jirannya, jadi garis luar kekal tertutup.
=> Pada persilangan, seperti tempat garis memotong bulatan, sisi yang menerus lurus disambungkan: lengkok dengan lengkok, garis dengan garis, dan bulatan kekal bulat.
:::

::: icon=erase {{ui:sketch.erase}}
= Membuang titik, garis atau bahagian lengkok yang anda klik atau seret.
Klik titik atau garis untuk membuangnya.
Seret tetingkap merentasi beberapa item untuk membuang semua yang berada di dalamnya.
Apabila sesuatu dipilih, butang ini memadamkan pilihan tersebut.
Untuk membuang hanya sebahagian daripada bulatan, misalnya untuk bucu bulat, klik tepat pada bahagian lengkok di antara dua titik itu.
=> Selebihnya kekal.
:::

::: Menutup jurang
Seret satu hujung terbuka ke atas hujung yang satu lagi, contohnya selepas memadamkan satu sisi heksagon.
=> Ia menjajar di situ dan kedua-duanya menjadi satu titik, jadi garis luar tertutup semula.
:::

::: icon=image {{ui:sketch.addImage}}
= Meletakkan gambar templat di bawah lakaran untuk disurih.
Letakkan gambar templat di bawah lakaran untuk menekapnya, lihat [Gambar sebagai templat](#a-picture-as-template).
:::

### Papan keratan dan sejarah

::: Salin, tampal, duplikasi, padam
{{ui:editor.tool.copy}}, {{ui:editor.tool.paste}}, {{ui:editor.tool.duplicate}} dan {{ui:editor.tool.delete}} berfungsi pada titik, garis dan gambar yang dipilih, seperti dalam editor 3D; [[Ctrl]]+[[X]] memotong.
=> Geometri yang ditampal dan diduplikasi mendarat di sebelah yang asal dengan jarak sekurang-kurangnya 10 mm, dalam langkah penuh grid snap, di tempat kosong yang tidak menyentuh mana-mana garis sedia ada, jadi ia tidak pernah bercantum dengan apa yang sudah ada.
=> Ia kekal dipilih, supaya anda boleh terus menyeretnya ke tempatnya.
=> Untuk meletakkan salinan di tempat yang anda mahu, pilih beberapa bahagian (atau gambar templat), tahan [[Alt]] ([[Option]] pada Mac) dan seret salah satu garisannya, ruang di dalam bingkainya atau gambar itu. Satu garisan yang dipilih sahaja akan dibengkokkan oleh seretan itu.
=> Jika anda kemudian menekan [[Ctrl]]+[[D]], salinan seterusnya bergerak sejauh itu lagi ke arah yang sama, seperti dalam editor 3D: satu seretan dan beberapa tekanan menghasilkan satu baris penuh. Begitu juga dengan salinan yang anda gerakkan selepas menduplikasinya. Salinan begini juga boleh menyentuh atau melintasi garisan lain. Sebaik sahaja anda memilih sesuatu yang lain, atau memutar salinan atau mengubah saiznya, salinan seterusnya diletakkan di tempat kosong semula.
{{ui:sketch.undo}} dan {{ui:sketch.redo}} mengundur dan maju semula satu langkah.
:::

### Nota

::: {{ui:editor.tool.note}} | [[N]]
Klik {{ui:editor.tool.note}} di bawah {{ui:sketch.viewControls}}, kemudian klik di mana nota patut diletakkan: di mana-mana sahaja, pada garis juga.
Seret pin untuk mengalihkannya; klik pada pin melipat kad itu.
=> Nota bagi sesuatu lakaran adalah milik jasadnya: dalam paparan 3D ia berada di atas jasad yang diekstrud atau disapu dan pada profil yang dilukis bagi jasad yang diputar, dan ia bergerak bersamanya.
=> Membuka semula lakaran menunjukkan semua nota jasad tersebut, termasuk yang diletakkan dalam 3D.
{{ui:sketch.undo}} mengundur nota seperti garis, dan {{ui:sketch.cancel}} membuang perubahan pada nota.
> Lebih lanjut dalam bab [Pengukuran dan nota](chapter:measuring-and-notes).
:::

### Paparan dan dimensi

::: Menggerakkan paparan
Sorot dengan butang tengah tetikus, atau dengan [[Shift]] atau [[Ctrl]] bersama butang kanan tetikus, seperti dalam editor 3D. Menyeret dengan butang kiri sambil menahan [[Ctrl]] juga menyorot paparan.
Tanpa butang tengah tetikus, misalnya pada pad sentuh komputer riba, {{ui:camera.showScrollbars}} dalam {{ui:camera.controls}} memberikan lakaran dua bar skrol yang sama seperti editor 3D: satu di sepanjang bahagian bawah, satu di tepi kanan.
Apabila tiada apa-apa dipilih, [[Ctrl]] bersama kekunci anak panah turut menggesernya: sepersepuluh paparan setiap tekanan, separuh dengan [[Shift]] juga; lakaran bergerak ke arah yang ditunjukkan.
[[Home]] menunjukkan semula keseluruhan satah kerja, [[F]] mengezum ke pilihan (jika tiada apa-apa dipilih, ia melakukan perkara yang sama seperti [[Home]]), dan [[+]] serta [[−]] mengezum masuk dan keluar, seperti dalam editor 3D.
Apabila tiada apa-apa dipilih, klik dua kali pada tempat kosong untuk menggesernya ke tengah paparan.
> {{ui:workspace.doubleClickCentersView}} dalam tetapan mematikan klik dua kali tersebut.
:::

= {{ui:sketch.showMeasurements}} menyembunyikan dan memaparkan panjang garis, sudut serta koordinat titik dalam lakaran.

::: Dimensi
Klik garis atau titik.
=> Lakaran menunjukkan panjang garis, atau bagi titik, panjang garis-garis yang bertemu di situ.
{{ui:sketch.showMeasurements}} dalam bar paparan di sebelah kiri menyembunyikan dan memaparkan dimensi ini apabila ia menghalang, contohnya semasa membentuk lengkung. Apabila penunjuk berada di atas titik, label kecil di sebelahnya menunjukkan X dan Y titik itu, dalam unit ruang kerja, dari titik asal lakaran, dan mengikut titik semasa ia diseret; butang tersebut turut menyembunyikan label ini.
{{ui:camera.tapeTools}} dalam bar paparan di sebelah kiri mengukur jarak antara dua titik; ia tetap berfungsi walaupun dimensi disembunyikan.
:::

![Garis luar berbentuk L. Pada titik bucu yang dipilih di sebelah kiri atas, panjang kedua-dua garis ditunjukkan dalam milimeter, dan sudut antara kedua-duanya dalam darjah.](shot:sketch-outline)

::: Menaip panjang
Klik pil dimensi bagi garis lurus dan taip panjangnya.
[[Enter]] menerapkannya, [[Esc]] membatalkannya.
=> Garis mengekalkan arahnya, titik permulaannya kekal di tempatnya, dan garis di hujung satu lagi mengikutinya. Jika titik hujung dipilih, titik itu yang bergerak.
[[Alt]]+[[Enter]] sebaliknya memanjangkan garis ke kedua-dua sisi mengelilingi titik tengahnya.
=> Pada lengkung, pil hanya menunjukkan panjangnya.
:::

## Garis mengikut nombor

Setelah anda menetapkan titik pertama dengan {{ui:sketch.line}} atau {{ui:sketch.smooth}}, taip sahaja satu nombor: dua medan dibuka di sebelah garis, {{ui:sketch.typedLength}} dalam unit ruang kerja dan {{ui:sketch.typedAngle}} dalam darjah. [[<]] atau [[Tab]] berpindah ke sudut, jadi "50<30" menghasilkan garis sepanjang 50 mm pada 30°, seperti dalam AutoCAD. [[Enter]] menetapkan titik tersebut, dan anda boleh terus menaip garis seterusnya; [[Esc]] menutup medan tanpa menamatkan rantaian garis.

Sudut mengira melawan arah jam dari kanan: 0° ke kanan, 90° ke atas, 180° ke kiri, 270° ke bawah. Biarkan ia kosong dan garis akan mengikut penunjuk, jadi anda hanya memberikan panjang dan menunjukkan arah dengan tetikus. Hasil tambah seperti "40+12.5" berfungsi dalam kedua-dua medan. Jika titik akan mendarat terlalu jauh di luar plat, medan itu menyatakannya dan menunggu nilai lain.

## Melengkungkan sisi lurus

Pilih garis lurus dan klik {{ui:sketch.curveLine}} pada bar yang muncul: sisi itu melendut menjadi lengkung, seperti dalam Tinkercad, dan menunjukkan kedua-dua pemegangnya. Seret pemegang tersebut untuk membentuk lengkung; lebih jauh pemegang berada di luar, lebih kuat lengkungannya. Di bawah penunjuk, pemegang bertukar menjadi jingga, dan ia juga menangkap klik di sebelahnya sedikit, supaya gambar templat di bawahnya tidak bergerak secara tidak sengaja. {{ui:sketch.straightenLine}} meluruskan sisi itu semula. Titik yang anda pilih boleh dibulatkan dengan {{ui:sketch.smooth}}: ia mendapat pemegangnya sendiri dan garis di sebelahnya menjadi lengkung. Apabila tiga atau lebih titik dipilih, {{ui:sketch.curveThroughPoints}} pada bar membentangkan satu lengkung mengalir dari titik pertama hingga terakhir, melalui setiap titik di antaranya, seperti cara alat {{ui:sketch.smooth}} melukisnya; garis di luar kedua-dua hujung kekal sebagaimana adanya. Program lain memanggil ini "Fit curve" atau "Fit point spline". Kedua-duanya berbeza: {{ui:sketch.curveLine}} melengkungkan setiap sisi yang dipilih secara berasingan dan mengekalkan bucu di antaranya, untuk gerbang pada satu sisi; {{ui:sketch.curveThroughPoints}} menjalankan satu lengkung melalui titik-titik tanpa bucu yang tinggal, untuk melicinkan tepi tekapan yang bergerigi. Klik satu pemegang dan ia menyala: kekunci anak panah kemudian menggerakkannya sebanyak satu langkah grid, dengan [[Shift]] sebanyak langkah yang lebih besar, supaya anda boleh menetapkan lengkung dengan tepat. {{ui:sketch.flipCurve}} meletakkan lengkungan sisi melengkung di sebelah satu lagi garis antara kedua hujungnya, apabila ia melengkung ke arah yang salah. {{ui:sketch.splitHandles}} pada bar memisahkan pemegang bagi satu titik lengkung terpilih atau beberapa titik dan garisan terpilih serentak dalam satu langkah buat asal tanpa mengubah bentuk; bucu tajam tanpa pemegang dan titik terkunci dibiarkan seperti asal.

Sebuah titik menunjukkan jenisnya melalui bentuknya: **bulatan** ialah titik licin, **segi empat sama** ialah titik yang pemegangnya bergerak sendiri-sendiri (pemegang terpisah), **berlian** ialah sudut tanpa pemegang.

Dengan {{ui:sketch.select}}, [[Alt]] dan klik pada titik menukar sudut menjadi titik licin, dan titik licin atau dipisahkan kembali menjadi sudut. Tahan [[Alt]] semasa memegang pemegang: kedua-dua pemegang berpisah dan hanya sebelah itu bergerak. [[8]] memisahkan pemegang titik licin yang dipilih.

Dengan {{ui:sketch.select}}, tahan [[Alt]] dan seret di mana-mana sepanjang garisan untuk membengkokkan sisi lurus terus menjadi lengkung atau membentuk semula lengkung dengan pratonton langsung; titik hujung kekal di tempatnya dan pemegang dilaraskan secara automatik (titik licin mengekalkan pemegang bertentangan sebaris). Melepaskan menyimpan sebagai satu langkah buat asal, [[Esc]] membatalkan, dan seretan biasa masih menggerakkan garisan.

Nilai boleh ditaip juga. Titik yang dipilih menunjukkan {{ui:sketch.selectionX}} dan {{ui:sketch.selectionY}} pada bar: kedudukannya dalam unit ruang kerja, dari titik asal lakaran, dengan Y mengira ke atas. Klik satu pemegang dan bar menunjukkan {{ui:sketch.handleX}} dan {{ui:sketch.handleY}} pula: kedudukan pemegang dari titiknya sendiri. Pada titik licin, pemegang bertentangan ikut berpusing. Berikan pemegang padanan di sebelah satu lagi nilai Y yang sama dan nilai X dengan tanda bertentangan, dan lengkung terhasil terpantul dengan tepat; {{ui:sketch.mirror}} memantulkan seluruh separuh sekaligus.

Untuk menjajarkan dua garis lurus, pilih garis yang patut diputar dan klik {{ui:sketch.makeParallel}} atau {{ui:sketch.makePerpendicular}} pada bar, kemudian klik garis yang satu lagi. Garis yang dipilih berputar mengelilingi salah satu hujungnya sehingga ia selari atau bersudut tegak dengan garis yang satu lagi, walau apa pun sudutnya, dan mengekalkan panjangnya; garis yang satu lagi kekal di tempatnya. Pada sisi lurus garis luar tertutup, keseluruhan bentuk berputar mengelilingi hujung itu supaya bentuknya kekal utuh, kecuali jika garis yang satu lagi ialah sisi bentuk yang sama: dalam kes itu, hanya sisi yang dipilih berputar. Apabila kedua-dua garis bertemu pada satu bucu, ia berputar mengelilingi bucu itu. Ia adalah langkah sekali sahaja: tiada apa yang kekal berpaut, jadi mana-mana garis boleh dialihkan selepas itu.

![Sisi bawah garis luar berbentuk L dibengkokkan menjadi lengkung, dengan kedua-dua pemegangnya di hujung.](shot:sketch-curve)

## Membaca dan menaip sudut

Klik titik bucu di tempat **dua garis lurus** bertemu: di sebelah panjangnya, layerling menunjukkan **sudut** di antara kedua-duanya dalam darjah, dengan lengkok kecil. Pada garis luar tertutup, ia ialah sudut di dalam bentuk, jadi lekukan berjumlah melebihi 180°. Klik nilai itu dan taip sudut baharu. Salah satu daripada dua garis itu kemudian berputar mengelilingi bucu dan mengekalkan panjangnya, manakala yang satu lagi kekal di tempatnya. Garis yang berputar dilukis putus-putus; [[Tab]] bertukar kepada garis yang satu lagi, [[Enter]] menerapkan dan [[Esc]] membatalkan. Apa sahaja yang bersambung pada hujung jauh garis yang diputar akan mengikutinya.

Titik yang dikunci kekal di tempatnya, dan nilai yang ditaip berfungsi mengelilinginya: panjang menggerakkan hujung bebas garis, dan sudut memutarkan garis yang hujung jauhnya bebas. Satu titik tunggal boleh dikunci juga: pilihnya dan tekan [[Ctrl]]+[[L]]. Dengan cara itu anda boleh membina garis luar dengan tepat satu bucu demi satu bucu: kunci satu bucu, taip panjang dan sudut garis seterusnya, kunci hujungnya, dan teruskan.

Mengalih titik mengubah tiga sudut: pada titik itu sendiri dan pada dua bucu jiran di hujung jauh garisnya. Jadi layerling menunjukkan kedua-dua sudut itu juga, dan setiap satunya boleh diklik dan ditaip. Dengan cara itu anda boleh menetapkan, misalnya, bucu kiri bawah kepada 75.5° semasa titik kiri atas, yang bergerak kerananya, dipilih. Anda boleh membuat pengiraan di sini juga, contohnya "90-14.5".

Bucu tidak menunjukkan sudut di tempat lengkung bertemu dengannya, atau di tempat lebih daripada dua garis bertemu. Butang {{ui:sketch.showMeasurements}} dalam bar paparan di sebelah kiri menyembunyikan sudut bersama-sama panjangnya.

## Membulatkan atau menyerongkan bucu

= {{ui:sketch.chamferCorner}}: memotong bucu garis luar secara serong.
= {{ui:sketch.filletCorner}}: membulatkan bucu garis luar mengikut jejari yang anda tetapkan.

Klik titik bucu dan pilih {{ui:sketch.filletCorner}} atau {{ui:sketch.chamferCorner}}. Medan kecil muncul untuk {{ui:sketch.filletRadius}} atau {{ui:sketch.chamferDistance}}. Masukkan saiz dan sahkan dengan tanda semak. Ini berfungsi untuk bucu di antara dua garis lurus. Medan itu bermula dengan saiz yang terakhir anda gunakan, berasingan untuk pembundaran dan chamfer, jadi bucu seterusnya mendapat yang sama dengan satu klik dan [[Enter]].

Beberapa bucu serentak juga berfungsi: pilihnya dengan [[Shift]] dan satu klik setiap satu, atau tarik bingkai di sekelilingnya, dan pilih {{ui:sketch.filletCorner}} atau {{ui:sketch.chamferCorner}} daripada bar yang muncul. Kesemuanya mendapat jejari atau jarak yang sama. Apabila dua bucu yang dipilih berkongsi satu sisi, setiap satu mengambil paling banyak 45 % daripadanya, jadi segi empat tepat yang dibulatkan sekelilingnya terhasil sama pada setiap bucu. Titik yang bukan bucu di antara dua garis lurus dikecualikan, dan mesej menyatakan bilangannya. Bingkai di sekeliling keseluruhan bentuk, atau klik di dalamnya, memilih bucu dan garisnya bersama-sama, dan bar kemudian menawarkan {{ui:sketch.curveLine}} dan {{ui:sketch.straightenLine}} untuk semua garis yang dipilih di sebelah alat bucu.

![Bucu di sebelah kiri atas dibulatkan dengan jejari 12 mm.](shot:sketch-fillet)

## Memantulkan

= Mencerminkan salinan titik dan garis yang dipilih merentasi paksi menegak atau mendatar, atau merentasi garis lurus.

Pilih titik dan garis (klik, [[Shift]] dan klik, atau tarik bingkai di sekelilingnya) dan klik {{ui:sketch.mirror}} pada bar. Kemudian pilih paksi: {{ui:sketch.mirrorLeftRight}} memantulkan merentasi paksi menegak melalui tengah plat, {{ui:sketch.mirrorTopBottom}} merentasi paksi mendatar, dan {{ui:sketch.mirrorAcrossLine}} merentasi garis lurus lakaran yang anda klik seterusnya. Salinan ditambah di sebelah satu lagi dan yang asal kekal; tiada apa yang berpaut, jadi anda boleh mengubah mana-mana satu secara berasingan. Titik yang terletak pada paksi dikongsi, jadi separuh garis luar yang hujungnya terletak pada paksi menjadi satu garis luar tertutup: lukis separuh pendakap, pilihnya, pantulkannya dan jadikan jasad. Garis binaan menjadi paksi yang baik. [[Esc]] membatalkan.

## Garisan binaan

Garisan binaan membantu anda meletakkan titik tanpa menjadi sebahagian daripada jasad. Ia dilukis dengan garisan putus-putus dan tidak pernah dikira sebagai garisan luar: anda boleh menariknya sejauh mana pun melepasi bentuk yang anda suka dan jasad tidak akan membesar.

- Hidupkan {{ui:sketch.construction}} ([[6]]) dalam kumpulan {{ui:sketch.group.draw}}. Garisan baharu, termasuk yang ditaip mengikut ukuran, kemudiannya menjadi garisan binaan. Butang tersebut bertukar kembali kepada garisan biasa.
- Garisan yang telah anda lukis menjadi garisan binaan apabila anda mengkliknya dan memilih {{ui:sketch.makeConstruction}}. {{ui:sketch.makeSolid}} menjadikannya garisan biasa semula. Ini juga berfungsi untuk beberapa garis yang dipilih atau keseluruhan bentuk yang dipilih (seret bingkai atau tekan [[Ctrl]]+[[A]]): satu klik menukar semua garis yang dipilih dalam satu langkah buat asal. Melukis garisan biasa dari satu hujung garisan binaan ke hujung yang satu lagi menggantikannya sebagai garisan biasa.
- Titik baharu melekap pada tempat garisan binaan bersilang dengan garisan lain, gegelang biru menunjukkannya, dan pada hujung garisan binaan. Begitulah cara anda meletakkan bucu pada bahagian tengah, pada jarak tetap dari tepi atau pada persilangan, tanpa perlu mengira.
- Titik baharu juga melekap pada bahagian tengah setiap garisan lurus dalam lakaran, pada pusat setiap bulatan dan bucu bulat, serta pada bahagian tengah sisi kotak yang ditunjukkan di bawahnya. Titik yang sedang diseret mengabaikan bahagian tengah garisannya sendiri.
- Pilihan yang anda seret melekap dengan bahagian tengahnya serta titik-titiknya sendiri: ia mendarat pada hujung, bucu dan bahagian tengah garisan lain, pada pusat bulatan dan garis luar tertutup lain, tempat garisan binaan bersilang dan pada bucu jasad di bawahnya; gegelang biru menunjukkan lokasinya. Bentuk yang diletakkan atau diseret masuk daripada {{ui:sketch.addShape}} juga mendarat dengan bahagian tengahnya pada titik-titik ini. Tahan [[Alt]] untuk kekal pada grid sahaja.
- {{ui:sketch.fromMiddle}} ([[7]]) dalam kumpulan {{ui:sketch.group.draw}} melukis garisan dari bahagian tengahnya: klik bahagian tengah dahulu, kemudian hujungnya, dan garisan memanjang dengan panjang yang sama ke sebelah lagi. Bahagian tengah itu menjadi titiknya sendiri. Klik butang itu sekali lagi untuk melukis garisan biasa.
- Garisan binaan tidak memotong garisan luar di tempat ia bersilang dengannya. Semasa memutar, ia juga boleh terletak di sebelah kanan paksi.

## Membina jasad daripadanya

Untuk penyemperitan, anda boleh menetapkan {{ui:sketch.extrudeHeight}} terlebih dahulu pada bar di bahagian atas (10 mm secara lalai; apabila menyunting jasad sedia ada, ketinggian semasanya dipaparkan). Klik {{ui:sketch.finishSketch}}. Garisan luar itu berdiri sebagai satu jasad di atas satah kerja. Dalam tetapannya, anda boleh mengubah ketinggian, warna dan segala yang lain seperti mana-mana bentuk lain. Apabila anda mengubah saiznya, layerling membinanya semula daripada lakaran sejurus selepas itu, dan lakaran tersebut membesar bersamanya. Oleh itu ia kekal sebagai jasad tepat yang menerima serong dan fillet, dan kali berikutnya anda mengeditnya, lakaran itu mempunyai saiz yang sama seperti jasad tersebut.
Lakaran yang tiada apa-apa di dalamnya sekadar ditutup oleh {{ui:sketch.finishSketch}}, sama seperti {{ui:sketch.cancel}}. Jika anda membuka lakaran jasad dan memadam semua isinya, {{ui:sketch.finishSketch}} akan membuang jasad itu; Buat Asal mengembalikannya. Jika garisan luar tidak tertutup, mesej akan menyatakannya dan hujung yang terbuka akan dilingkari warna merah sehingga anda mengubah lakaran tersebut.

Beberapa garisan luar dalam satu lakaran menjadi satu jasad; {{ui:editor.tool.ungroup}} atau {{ui:inspector.separateParts}} menjadikan setiap garisan luar sebagai jasad tersendiri. Sebaiknya lakukan ini sebelum membulatkan tepi supaya setiap bahagian mengekalkan lakarannya sendiri.

Setiap garisan luar tertutup mestilah jelas kelihatan. Di mana tiga atau lebih garisan bertemu sehingga laluan itu terbuka, contohnya dua bucu segi empat tepat disambungkan melalui laluan kedua, {{ui:sketch.finishSketch}} tidak membina apa-apa: titik-titik tersebut dilingkari warna merah sehingga anda memadam garisan yang tidak diperlukan di situ. Dua garisan luar yang berkongsi hanya satu titik adalah dibolehkan. Garisan yang tidak berada pada mana-mana garisan luar tertutup, seperti hujung yang terkeluar, bukan sebahagian daripada jasad, dan mesej akan menyatakan berapa banyak garisan sedemikian yang ada. Sisi yang tiada panjang, yang terhasil akibat menyeret titik ke atas titik jirannya, akan dilipat hilang.

= {{ui:sketch.showPartEdges}} bertukar antara memaparkan semua tepi jasad lain pada satah lakaran, garis luar samar sahaja, atau menyembunyikannya.

Jika satah kerja terletak pada sisi sesuatu jasad, anda melukis mengikut cara anda melihat sisi tersebut: arah atas dalam lakaran adalah arah atas pada jasad yang siap juga. Garisan luar jasad yang samar dalam paparan lakaran menunjukkan tempat ia berdiri. Jika satah kerja memotong merentasi jasad, paparan lakaran menunjukkan garisan luar keratan itu sebaliknya, jadi jasad berongga kelihatan seperti gegelang dan anda boleh menjajarkan lakaran dengan dindingnya. Titik yang anda tetapkan atau seret berhampiran bucu garisan luar ini melekap tepat ke atasnya; gegelang biru kecil menunjukkannya. Dengan cara itu anda membawa tepi jasad lain ke dalam lakaran, walaupun satah kerja tidak terletak tepat padanya. Untuk menyurih di sekeliling hasil kerja sedia ada, hidupkan {{ui:sketch.showPartEdges}} (butang lapisan dalam butang paparan di sebelah kiri): semua tepi jasad kemudiannya dilukis pada satah lakaran, nipis dan samar, seolah-olah anda melihat menembusinya, walau pada ketinggian mana pun ia terletak. Satah yang berdiri tegak, contohnya diletakkan pada muka hadapan, menunjukkan paparan hadapan dengan cara ini. Pilihan ini disimpan dalam pelayar.
Butang dengan ikon lapisan dalam bar paparan mempunyai tiga keadaan: bahagian dengan semua tepinya, garisan luarnya yang pudar sahaja, atau ditinggalkan sama sekali apabila ia hanya mengganggu; bahagian yang ditinggalkan tidak akan dilekapi. Titik yang anda lukis atau seret berhampiran ketinggian atau sisi titik lain dalam lakaran sejajar dengannya, dan garisan biru putus-putus menunjukkannya; [[Alt]] mengekalkan titik pada grid sahaja. Klik di dalam bingkai pilihan, bukan pada mana-mana garisannya, untuk melepaskan pilihan tersebut, jadi anda tidak perlu mengezum keluar untuk mencari ruang kosong.

![Garisan luar telah menjadi jasad. Bucunya dibulatkan.](shot:sketch-result)

Dengan {{ui:inspector.editSketch}} anda boleh kembali ke lakaran pada bila-bila masa untuk mengubahnya. Klik dua kali pada jasad melakukan perkara yang sama, seperti dalam Tinkercad (jasad yang dikunci kekal tertutup); {{ui:workspace.doubleClickOpensSketch}} dalam tetapan mematikannya. Jika anda menyelesaikan lakaran tanpa mengubah apa-apa, jasad itu kekal seperti sedia ada. Jika tidak, jasad itu dibina semula dengan tepi baharu. Fillet dan serongnya diletakkan semula pada tepi yang terletak di tempat asalnya, selagi jasad baharu mempunyai bilangan tepi yang sama seperti yang lama: titik digerakkan, sisi dipanjangkan. Jika terdapat bucu yang lebih atau kurang, ia ditinggalkan, dan mesej menyatakan berapa banyak yang ditinggalkan; pengosongan, ofset atau muka yang dipadam sentiasa hilang, dan fillet serta serong pada jasad sedemikian turut hilang bersamanya. Buat Asal mengembalikan semuanya. Jasad yang anda putar atau gerakkan dalam editor 3D dibuka di tempat ia berdiri di atas plat, dipusingkan seperti yang anda lihat di sana dan pada grid plat; hanya jasad yang dicondongkan atau dicerminkan dibuka dalam bingkainya sendiri.

Lakaran dengan beberapa garisan luar menghasilkan satu jasad, dan garisan luar yang bertindih bercantum di dalamnya. Untuk menjadikan setiap garisan luar berdiri sendiri, pilih jasad itu dan klik {{ui:inspector.separateParts}}: setiap garisan luar bahagian luar menjadi jasadnya sendiri, bersama lubang-lubang yang terletak di dalamnya, dan mengekalkan ketinggian, warna dan tempat jasad tersebut. Setiap bahagian mempunyai lakarannya sendiri untuk diedit, bersama garisan binaan, jadi anda boleh menaikkan atau menurunkan bahagian itu satu demi satu serta mencantumkan atau memotongnya selepas itu. Rawatan tepi menghalang perkara ini: jasad itu kemudiannya diasingkan sebagai jaringan (mesh).

**Jenis jasad lain daripada lakaran yang sama:** lencana di bahagian atas lakaran menyatakan ia menjadi apa, {{ui:sketch.modeBadgeExtrude}}, {{ui:sketch.modeBadgeRevolve}} atau {{ui:sketch.modeBadgeSweep}}. Klik padanya dan pilih yang lain, termasuk semasa anda mengedit jasad sedia ada: SVG yang diimport, yang masuk secara tersemperit, menjadi pasu atau tombol apabila anda menukarnya kepada {{ui:sketch.modeBadgeRevolve}}. Garisan luar yang merentasi paksi bergerak ke kiri sehingga tepi kanannya terletak pada paksi, supaya separuh keratan rentas SVG berpusing mengelilingi sisi lurusnya; [[Ctrl]]+[[Z]] membatalkan pergerakan itu. Apabila anda selesai, jasad baharu mengambil tempat, nama dan warna jasad lama, dengan tapaknya pada ketinggian yang sama. Rawatan tepi hilang.

### Pemutaran

Semasa memutar, anda melukis separuh keratan rentas **di sebelah kiri paksi** yang ditunjukkan dalam lakaran. Di sebelahnya anda melihat pratonton 3D bagi putaran tersebut. Ia menunjukkan serta-merta rupa bentuk jasad itu nanti. Anda boleh memusing, menggeser dan mengezumnya dengan tetikus; butang kecil di penjuru kanan atasnya, atau klik dua kali padanya, mengembalikan paparan pertama. Garisan luar mestilah tertutup, atau anda membina garisan terbuka sebagai lejang, lihat di bawah. Di penghujungnya klik {{ui:sketch.finishRevolve}}. Jasad lain dalam reka bentuk ditunjukkan dari hadapan, dalam paparan yang sama seperti profil, dengan paksi berdiri di tengah-tengah: lukis profil di sebelahnya atau di atasnya. Jasad berdiri di tempat anda melukisnya, dan garisan mendatar merentasi bahagian tengah lakaran ialah tanah: profil yang dilukis di atasnya menghasilkan jasad yang berdiri lebih tinggi, dan titik terendahnya ialah tapak jasad. Untuk jejari yang lebih besar, gerakkan profil lebih jauh dari paksi, melepasi tepi plat jika perlu: plat membesar bersama lakaran, gridnya mengikut apabila anda melepaskannya, dan butang tolak mengezum keluar sehingga semuanya muat.

Jasad yang diputarkan ialah jasad tepat, sama seperti yang tersemperit: ia menerima serong dan fillet, dan anda boleh mengosongkannya untuk dijadikan cawan atau pasu. Jasad yang diputarkan dengan layerling versi lebih lama ialah jaringan (mesh); buka {{ui:inspector.editSketch}} dan selesaikannya semula untuk menjadikannya tepat. Profil yang merentasi paksi tidak dapat dibina secara tepat dan menjadi jaringan, seperti sebelum ini. Jika anda menskala jasad yang diputarkan dalam editor 3D, sekelilingnya atau pada ketinggian, lakarannya mengambil saiz baharu: profil diskala merentas paksi dan pada ketinggian dari kakinya, jadi jasad kekal sebesar yang anda buat apabila anda menyunting lakaran itu lagi. Penskalaan yang tidak dapat diikuti oleh profil, contohnya yang bujur, akan hilang apabila anda mengubah lakaran itu dan menyelesaikannya; satu notis memberitahunya semasa anda membukanya.

**Permukaan bulat yang lebih licin: {{ui:prop.revolveSmoothness}}.** Jasad putaran tepat dipotong kepada faset rata kecil untuk paparan, eksport dan cetakan, dan pada pasu yang besar ia mungkin kelihatan pada cetakan. Pilih jasad tersebut dan tetapkan {{ui:prop.revolveSmoothness}} dalam panel sifat kepada {{ui:prop.revolveSmoothnessFine}} atau {{ui:prop.revolveSmoothnessExtraFine}}: permukaan bulat dipotong lebih halus, dengan pertambahan bilangan segi tiga dan reka bentuk yang lebih perlahan. Heliks atau putaran jaringan menggunakan {{ui:prop.sides}} untuk tujuan ini sebaliknya.

**Satu untaian berterusan: {{ui:prop.pitch}}.** Putaran menukar garisan luarnya menjadi gegelang tertutup. Pilih jasad yang diputarkan dan berikannya {{ui:prop.pitch}} melebihi 0 dalam panel sifat, iaitu jarak ia menaik bagi setiap pusingan, dan garisan luar itu berlingkar sebagai heliks sebaliknya: satu untaian berterusan, seperti filamen pada gelendong atau gegelung. {{ui:prop.sweep}} kemudiannya menjadi {{ui:prop.turns}}, sehingga 200; nombor negatif memusing ke arah kiri. Pusingan yang lebih rapat daripada ketinggian garisan luar akan bercantum menjadi satu jasad, jadi teras padu dengan pic halus juga boleh dihasilkan. Heliks dibina sebagai jaringan, jadi fillet, serong dan pengosongan tidak berfungsi padanya; kekalkan {{ui:prop.sides}} rendah apabila pusingannya banyak. Pic 0 menghasilkan gegelang semula.

## Menyapu di sepanjang laluan

{{ui:sketch.sweep}} menarik garisan luar di sepanjang laluan: saluran kabel yang membelok di bucu, konduit, pelindung di sekeliling tali sawat, gegelang di sekeliling heksagon. Ia terletak di sebelah {{ui:sketch.extrude}} dan {{ui:sketch.revolve}} dalam kumpulan {{ui:sketch.group.create}}.

Anda melukis dua perkara pada helaian yang sama:

- **Keratan rentas** sebagai garisan luar tertutup, seperti biasa. Lukiskannya sebagaimana anda melihatnya apabila memandang di sepanjang laluan dari permulaannya: merentasi laluan ialah kiri dan kanan lakaran, manakala atas ialah atas pada jasad yang siap. Keratan berongga, saluran atau tiub, ialah satu garisan luar dengan satu lagi garisan luar di dalamnya. Secara lalai, keratan berada di tengah-tengah laluan. Menu di sebelah lencana mod di bahagian atas membolehkan anda meletakkan tepi kiri atau kanannya pada laluan sebaliknya ({{ui:sketch.sweepAnchorLeft}}, {{ui:sketch.sweepAnchorRight}}, dilihat menghala di sepanjang laluan), supaya rel boleh berada pada satu sisi garisan atau mengikut tepi sesuatu bahagian. Jasad berdiri di atas satah lakaran dengan titik terendah keratan tersebut.

- **Laluan** sebagai {{ui:sketch.construction}}: hidupkannya dan lukis garisan atau lengkung, satu rantaian, terbuka atau tertutup (rantaian tertutup menghasilkan gegelang). Laluan terletak rata dalam satah lakaran.

![Lakaran untuk sapuan: keratan rentas sebagai garis luar tertutup, laluan sebagai garisan pembinaan putus-putus.](shot:sweep-sketch)

Lukis keratan berhampiran hujung laluan tempat ia patut bermula; laluan bermula pada hujung yang paling hampir dengannya. Kemudian klik {{ui:sketch.finishSweep}}. Bucu daripada bahagian lurus menjadi sambungan temu serong (mitre), lengkung kekal licin, dan keratan kekal tegak sepanjang jalan. Jasadnya tepat, seperti yang tersemperit: fillet, serong dan eksport STEP berfungsi padanya. Jika garisan luar tertutup atau laluan tiada, atau terdapat beberapa laluan yang berasingan, layerling akan menyatakannya. Dengan {{ui:inspector.editSketch}} anda boleh kembali ke lakaran dan mengubah keratan atau laluan. Anda juga boleh mengimport laluan terus daripada SVG dengan {{ui:sketch.importSvgConstruction}} (garis terbuka dibenarkan) dan keratan rentas dengan {{ui:sketch.importSvg}}, kedua-duanya pada saiz daripada fail.

![Jasad yang siap: keratan berongga mengikut laluan, dengan sambungan serong pada setiap sudut.](shot:sweep-body)

**Keratan yang berubah saiz: {{ui:sketch.sweepEndSize}}.** Medan di bahagian atas, di sebelah menu untuk tepi pada laluan, menyatakan betapa besarnya keratan di hujung laluan, dalam peratus daripada permulaannya. 30 mengecil ke hujung, untuk tanduk, cangkuk atau dahan; 150 melebar, untuk corong atau muncung; 100 mengekalkan saiznya. Keratan berubah secara sekata di sepanjang laluan dan mengelilingi bahagian tengahnya, jadi tiub bulat kekal berpusat pada laluannya; apabila tepi kiri atau kanannya berada pada laluan, tepi itu kekal di situ. Dinding keratan berongga berubah dalam nisbah yang sama. Laluan mestilah terbuka dan sama ada diperbuat daripada garisan lurus sahaja, yang bucunya menjadi temu serong, atau daripada garisan dan lengkung yang bersambung tanpa bucu tajam. Di sepanjang lengkok, saiz berubah tepat mengikut panjang; di sepanjang lengkung lain, ia boleh mendahului atau ketinggalan sedikit di pertengahan, dan kembali tepat di penghujungnya.

## Membina sebagai lejang

Biasanya kawasan di dalam garisan luar tertutup menjadi jasad. Dengan {{ui:sketch.stroke}} dalam bahagian {{ui:sketch.group.finish}}, anda membina garisan itu sendiri sebaliknya, dengan lebar yang anda tetapkan. Tandakan {{ui:sketch.strokeOn}} dalam tetingkap lejang; lakaran menunjukkan serta-merta apa yang terhasil.
Butang tersebut menghidupkan lejang semasa ia membuka tetingkap, jadi tanda semaknya sudah ditetapkan; buang tanda itu untuk membina kawasan tersebut semula.

- **Garisan luar tertutup** menjadi bingkai. {{ui:sketch.strokeAlign}} menentukan di mana dinding terletak: {{ui:sketch.strokeAlign.center}} pada garisan yang dilukis, {{ui:sketch.strokeAlign.inside}} di dalamnya atau {{ui:sketch.strokeAlign.outside}} di luarnya. Bahagian luar berguna untuk toleransi: lukis garisan luar lubang, contohnya tanggam bajang, dan berikannya lejang 0.2 mm di luar untuk mendapatkan kelegaan yang diperlukan cetakan.
- **Garisan terbuka** menjadi jalur, {{ui:sketch.strokeAlign.center}} pada garisan atau sepenuhnya di satu sisi ({{ui:sketch.strokeSide.left}} atau {{ui:sketch.strokeSide.right}}, dilihat mengikut arah garisan dilukis, supaya garisan yang dilukis menjadi tepi jasad). {{ui:sketch.strokeCap}} menetapkan rupa hujungnya: {{ui:sketch.strokeCap.flat}}, {{ui:sketch.strokeCap.square}} (lebih panjang separuh lebar) atau {{ui:sketch.strokeCap.round}}.
- {{ui:sketch.strokeJoin}} terpakai kepada kedua-duanya: {{ui:sketch.strokeJoin.miter}}, {{ui:sketch.strokeJoin.round}} atau {{ui:sketch.strokeJoin.bevel}}.

Lakaran mengekalkan garisan yang dilukis. Bukanya semula dan anda terus mengubah garisan dan lejang; nyahtandakan kotak tersebut dan kawasan itu dibina semula. Pada garis luar tertutup, lengkung biasanya kekal sebagai lengkung sebenar; pada garisan terbuka, dengan bucu serong atau dalam putaran, ia dipecahkan kepada bahagian lurus yang pendek.

Dalam putaran, lejang ialah dinding nipis: lukis dinding pasu atau cawan sebagai **satu garisan terbuka** di sebelah kiri paksi, tandakan {{ui:sketch.stroke}} dan tetapkan lebarnya, dan putaran akan memusingkan jalur itu. Apa yang merentasi paksi akan dipotong di situ.

## Isian dan siluet

Anda boleh menetapkan lejang tanpa membuka lakaran juga: dalam sifat jasad lakaran, pilih {{ui:prop.sketchFill.area}}, {{ui:prop.sketchFill.outside}}, {{ui:prop.sketchFill.inside}} atau {{ui:prop.sketchFill.center}} di bawah {{ui:prop.sketchFill}}, bersama {{ui:prop.sketchLineWidth}} dan {{ui:sketch.strokeJoin}}. Jasad dibina semula serta-merta, di tempat ia berdiri. Pilihan ini sepadan dengan mod isian import SVG Tinkercad: lalai, garisan luar dan garisan dalam. {{ui:prop.sketchFill.grow}} mengekalkan kawasan terisi dan membesarkannya mengikut lebar garisan di sekeliling, dengan bucu tajam, bulat atau serong: lapisan tapak di bawah logo untuk cetakan berbilang warna, yang mana lejang luar sahaja hanya akan memberikannya sebagai gegelang. {{ui:prop.sketchFill.shrink}} melakukan sebaliknya: kawasan kekal terisi dan tepinya bergerak masuk mengikut lebar garisan di sekeliling, termasuk lubang (lubang akan membesar). Gunakan kedua-duanya pada salinan satu lakaran untuk kesesuaian muatan: lubang pada saiz yang dilukis, bahagian yang melaluinya {{ui:prop.sketchFill.shrink}} sebanyak 0.5 mm, atau dinding di dalam bentuk yang dipotong daripada garisan luar yang sama. Lebar yang lebih besar daripada yang dibenarkan oleh garisan luar tidak meninggalkan apa-apa. Dalam tetingkap lejang lakaran, dua pilihan yang sama terletak di bawah {{ui:sketch.strokeAlign}}. Dengan garisan di luar, di dalam atau berpusat, {{ui:prop.sketchCuttingEdge}} menjadikan dinding tajam di bahagian atas: bahagian atasnya meruncing masuk ke lebar tersebut dengan serong 45° pada kedua-dua belah, seperti pada pemotong biskut. 0 membiarkan bahagian atas rata; tepi itu kekal apabila anda mengubah lebar garisan.

![{{ui:prop.sketchFill}}](shot:tool-sketch-fill)

{{ui:prop.sketchSilhouette}} meninggalkan setiap garisan luar yang terletak di dalam garisan luar lain: lubang dan apa sahaja yang terletak di dalamnya. Hanya garisan luar bahagian luar yang kekal. Bersama-sama dengan {{ui:prop.sketchFill.outside}}, ia menghasilkan pemotong biskut: import SVG dua kali, sekali dengan siluet sebagai kawasan untuk tapak dan sekali dengan siluet serta 1 hingga 2 mm lejang di luar sebagai dinding. Suis ini juga ada dalam tetingkap {{ui:sketch.stroke}} dalam mod lakaran.

Fillet dan serong pada tepi akan hilang apabila jasad dibina semula. {{ui:inspector.taper}} dan {{ui:inspector.twist}} kekal; tirus membesar atau mengecut bersama garisan luar.

## Dinding condong, untuk cop

Lakaran tersemperit mempunyai dinding menegak. Cop, acuan timbul atau penebuk memerlukan dinding yang condong, di luar dan di dalam, dengan ketebalan dinding yang sama sepanjangnya. layerling tidak mempunyai sudut draf untuk penyemperitan, tetapi bagi garisan luar biasa, {{ui:inspector.taper}} membolehkan anda mencapainya. Satu cara yang berkesan:

1. Lukis garisan luar dengan lubang yang diperlukan dan jadikan ia satu jasad. Duplikasi jasad tersebut ([[Ctrl]]+[[D]]).
2. Pada jasad pertama, hidupkan {{ui:prop.sketchSilhouette}}, supaya lubang itu diisi, dan berikannya bahagian bawah yang lebih lebar daripada bahagian atas dengan {{ui:inspector.taper}}.
3. Pada salinan tersebut, buka semula lakarannya dan padamkan garisan luar bahagian luar, supaya hanya garisan luar lubang yang tinggal. Selesaikan lakaran, tukar jasad kepada {{ui:inspector.hole}} dan berikannya bahagian bawah yang lebih sempit daripada bahagian atas dengan {{ui:inspector.taper}}.
4. Gerakkan lubang ke dalam jasad pertama, di tempat lubang itu berada tadi, dan kumpulkan kedua-duanya.

Dinding kini condong di luar dan di dalam. Tirus menskalakan keseluruhan garisan luar, jadi cara ini tepat untuk bentuk biasa, di mana anda boleh memilih saiz supaya dindingnya selari, dan hanya penghampiran untuk perincian halus seperti tulisan.

## Gambar sebagai templat

Dengan {{ui:sketch.addImage}}, anda meletakkan foto atau lukisan di bawah lakaran dan menyurihnya pada bila-bila masa, termasuk sebelum garisan pertama. Anda boleh menetapkan saiz, kelegapan dan kedudukannya. Apabila gambar sudah terletak dengan betul, kuncinya dengan [[Ctrl]]+[[L]] supaya anda tidak menggerakkannya secara tidak sengaja semasa melukis. Imej yang dikunci tidak akan menghalang: klik akan menembusinya, jadi anda boleh memilih garisan dan titik di atasnya serta menyeret bingkai pilihan merangkuminya. Ikon mangga di bucunya membuka kunci dengan satu klik; [[Alt]]+klik memilihnya tanpa membuka kunci. Jika tetapannya di tepi kanan menutupi gambar, seret tetapan itu ke tepi melalui bar tajuknya; klik dua kali pada bar tajuk tersebut untuk melabuhkannya semula. Gambar yang tidak dikunci yang dipilih bersama garisan atau titik akan bergerak bersama (apabila diseret, digerakkan dengan kekunci anak panah atau mengikut kedudukan yang ditaip), dan [[Alt]] sambil menyeret menarik keluar salinannya.

{{ui:sketch.imageBrightness}} dan {{ui:sketch.imageContrast}} memudahkan anda menjejak foto yang pudar atau gelap dengan tangan. Kedua-duanya hanya mengubah paparan, bukan gambar itu sendiri atau apa yang dibaca oleh jejakan automatik.

Di bawah {{ui:sketch.imageAlign}}, anda menjajarkan foto yang tidak diambil secara lurus:

- **{{ui:sketch.imageRotation}}:** Putar gambar mengelilingi pusatnya, menggunakan anak panah melengkung di luar bucunya atau sebagai nombor dalam darjah. Dengan [[Shift]], anak panah melekat dalam langkah 15°. Di dalam gelang yang muncul semasa memutar, ia melekat pada 22.5°, manakala di luarnya pada darjah bulat.
- **{{ui:sketch.centreImageX}}** dan **{{ui:sketch.centreImageY}}:** meletakkan pusat gambar pada X = 0 atau Y = 0. Untuk putaran, X = 0 ialah paksinya, jadi gambar itu akan terletak simetri mengelilinginya.
- **{{ui:sketch.calibrateImage}}:** Butangnya terletak di bahagian atas, tepat di bawah pratonton. Klik dua titik dalam gambar yang anda tahu jaraknya, seperti hujung pembaris atau diameter yang diketahui, kemudian taipkan jarak sebenar. Gambar diskalakan secara sekata supaya jarak tersebut tepat; titik pertama kekal di tempat asalnya.
- **{{ui:sketch.cropImage}}:** Pemegang pada bingkai kini memangkas gambar dan bukannya menskalakannya; bahagian yang dipotong kekal tersimpan dan akan muncul semula dengan {{ui:sketch.uncropImage}} atau apabila pemegang ditarik keluar semula.

Keempat-empat pilihan ini hanya mengubah rujukan, tidak sekali-kali lakaran.

**{{ui:sketch.traceImage}}**, dalam tetapan gambar, menetapkan titik untuk anda: ia menyurih garis luar bentuk dalam gambar – siluet, logo, perkataan – dan memaparkannya dalam warna merah di atas gambar, dengan titik segi empat sama untuk bucu dan titik bulat untuk titik licin. {{ui:sketch.traceDark}} atau {{ui:sketch.traceLight}} memilih bahagian gambar yang merupakan bentuk, {{ui:sketch.traceThreshold}} menetapkan titik peralihan antara gelap dan cerah, {{ui:sketch.tracePoints}} menentukan jumlah keseluruhan titik bagi garis luar (lebih sedikit menghasilkan lengkung yang lebih licin, lebih banyak mengikut gambar dengan lebih rapat), {{ui:sketch.traceCorners}} menentukan sudut belokan minimum untuk suatu titik dianggap sebagai bucu, {{ui:sketch.traceSpeck}} menentukan saiz bintik kecil yang diabaikan, dan {{ui:sketch.traceHoles}} mengekalkan bahagian tengah huruf seperti A atau O. {{ui:sketch.traceApply}} memasukkan garis luar ke dalam lakaran tepat di tempat gambar terletak, mengikut saiz, putaran dan pangkasannya, serta memilihnya: titik-titik ini ialah titik biasa yang boleh dialihkan, dilengkungkan atau dibuang, dan [[Ctrl]]+[[Z]] membatalkannya dalam satu langkah. Ia berfungsi paling baik dengan kontras yang jelas; potong keluar dahulu foto yang mempunyai latar belakang yang sibuk. Bahagian yang dibuang – di sekeliling garis luar, di dalam lubang, dan bahagian yang dipotong – ditutup oleh pratonton dengan warna plat, jadi hanya bahagian yang kekal sahaja kelihatan pada gambar. Garis luar yang terletak terlalu rapat sehingga lengkung yang longgar boleh bersilang akan menerima lebih banyak titik secara automatik; kad maklumat akan menyatakan hal ini. Untuk jidar di luar atau di dalam garis luar, berikan jasad lakaran lejang di luar atau di dalam garisannya, atau ofsetkan jasad yang telah siap.

Untuk foto – contohnya mainan di atas meja putih – pilih **{{ui:sketch.traceObject}}** di bawah {{ui:sketch.tracePart}}: latar belakang ialah warna di tepi gambar, dan semua bahagian yang menonjol daripadanya menjadi satu garis luar, tidak kira apa warnanya; {{ui:sketch.traceThreshold}} kemudian menetapkan sejauh mana ia mesti menonjol dengan jelas. Gambar berwarna-warni pada latar belakang yang sekata bermula dengan cara ini. {{ui:sketch.tracePickAreas}} menyurih kawasan tambahan: klik satu kawasan dalam gambar, contohnya tingkap, dan tompok warna yang serupa di sekitar titik itu akan disurih garis luarnya ({{ui:sketch.traceAreaTolerance}} menetapkan tahap keserupaannya). Lubang dan kawasan yang diklik disenaraikan di bawah {{ui:sketch.traceList}}; mengarahkan penuding pada satu item akan memaparkannya dalam pratonton, ✕ mengeluarkannya, dan jika {{ui:sketch.traceCut}} dimatikan, ia dilukis sebagai garisan pembinaan dan bukannya lubang. Kawasan yang mencecah tepi gambar ialah latar belakang dan tidak diambil. Bahagian yang tidak dapat dibezakan oleh ambang atau warna – seperti bayang yang sama gelap dengan roda di atasnya – dibuang menggunakan {{ui:sketch.traceTrim}}: klik bucu di sekelilingnya (klik pada bucu pertama, klik dua kali atau [[Enter]] akan menutupnya), dan garis luar akan mengikut potongan itu; ia disenaraikan sebagai “Potongan 1”.

Pokok di sebelah rumah, susuk di hadapan latar belakang yang sibuk – apabila tiada warna yang membezakan bentuk daripada bahagian lain, **{{ui:sketch.traceLasso}}** akan menangkapnya: klik secara kasar di sepanjang tepinya, dan di antara dua klik garisan itu akan mengikut tepi tersebut dengan sendirinya, termasuk di selekohnya; semasa anda menggerakkan penuding, pratonton sudah menunjukkan laluan yang akan diambilnya. Klik pada titik pertama, klik dua kali atau [[Enter]] menutupnya, manakala [[Esc]] membuangnya. Ia disenaraikan sebagai “Laso 1”, dengan pilihan {{ui:sketch.traceRegionAdd}} (kawasan itu menyertai bentuk) atau {{ui:sketch.traceTrim}} (ia dibuang); setiap potongan mempunyai pilihan yang sama. Di bawah {{ui:sketch.tracePart}}, **{{ui:sketch.traceLassoOnly}}** membentuk objek hanya daripada apa yang anda tangkap dengan cara ini – tiada bahagian lain daripada gambar.

![Lukisan sebuah rumah yang disurih sebagai objek, dengan ambang diturunkan untuk dindingnya yang cerah: laso magnetik telah memotong keluar pokok tersebut, dan lapan kepingan tingkap dipilih sebagai lubang.](shot:trace-house)

![Rumah sebagai jasad: tanpa pokok, dengan tingkap ditebuk menembusi dinding.](shot:trace-house-body)

## Kekunci dalam mod lakaran

| Kekunci | Kesan |
| --- | --- |
| [[Esc]] | letakkan alat nota; jika tidak, tamatkan garis yang sedang dilukis, kemudian letakkan alat semasa (kembali ke {{ui:sketch.select}}), kemudian kosongkan pilihan |
| [[Del]], [[Backspace]] | padam elemen yang dipilih |
| [[Ctrl]]+[[C]] | salin pilihan |
| [[Ctrl]]+[[X]] | potong pilihan |
| [[Ctrl]]+[[V]] | tampal |
| [[Ctrl]]+[[D]] | duplikasikan pilihan |
| [[Ctrl]]+[[Z]] | buat asal |
| [[Ctrl]]+[[Shift]]+[[Z]], [[Ctrl]]+[[Y]] | buat semula |
| [[Ctrl]]+[[A]] | pilih semua titik dan garisan |
| [[Ctrl]]+[[I]] | {{ui:sketch.addImage}} |
| [[Shift]] | semasa melukis: lekatkan garisan dalam langkah 15°; semasa menyeret: kekalkan pergerakan pada satu paksi |
| [[X]], [[Y]] | semasa melukis atau menyeret: kekalkan garisan atau gerakan pada paksi itu; kekunci yang sama sekali lagi melepaskannya |
| roda tetikus | semasa melukis: zum, dengan [[Z]] ditahan sedikit lebih panjang atau pendek; semasa menyeret: sedikit lebih panjang atau pendek, dengan [[Z]] ditahan zum |
| [[Alt]] | semasa menetapkan atau menyeret titik: pada grid sahaja, tiada pelekatan pada bucu dan titik tengah; dengan {{ui:sketch.select}}: klik pada titik menukar antara sudut dan titik licin, seret pemegang memisahkan kedua-dua pemegang, seret garisan membengkokkannya menjadi lengkung, seret pilihan beberapa bahagian atau gambar untuk menyeret salinan |
| digit, [[<]], [[Tab]], [[Enter]] | semasa melukis: taip dan tetapkan panjang serta sudut garisan seterusnya |
| [[1]] hingga [[5]] | semasa tidak melukis: pilih {{ui:sketch.line}}, {{ui:sketch.arc}}, {{ui:sketch.bezier}}, {{ui:sketch.smooth}} atau {{ui:sketch.freehand}}; dengan {{ui:sketch.select}} dan pilihan aktif, [[1]]–[[3]] menjadikan lurus/bucu, lengkung atau licin |
| [[6]], [[7]], [[8]] | semasa tidak melukis: togol {{ui:sketch.construction}}, {{ui:sketch.fromMiddle}} dan {{ui:sketch.bezierSplit}}; [[8]] memisahkan pemegang titik licin yang dipilih |
| [[R]] | putar lakaran tertutup sebanyak 45° |
| [[Ctrl]]+[[L]] | kunci atau buka kunci garis luar yang dipilih, atau imej templat |
| [[N]] | letakkan nota: klik seterusnya meletakkannya pada lakaran |
| [[Shift]]+[[N]] | tunjukkan atau sembunyikan nota |

> **Petua:** Lukis sesedikit titik yang diperlukan. Garis luar dengan beberapa titik yang diletakkan dengan baik menghasilkan jasad yang lebih licin berbanding susunan titik yang terlalu banyak dan berselirat.
