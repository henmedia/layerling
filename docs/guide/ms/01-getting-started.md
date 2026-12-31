---
title: Bermula
summary: Dari helaian kosong ke bahagian pertama anda untuk pencetak 3D, dalam lima minit, tanpa akaun dan tanpa perlu memasang apa-apa.
---

layerling ialah program reka bentuk untuk percetakan 3D yang berjalan terus dalam pelayar anda. Anda membina sesuatu bahagian daripada bentuk ringkas, memotong lubang padanya, membulatkan tepinya dan menghantarnya ke slicer anda. Tiada apa-apa yang perlu dipasang dan tiada pendaftaran diperlukan. Apa yang anda bina kekal pada komputer anda.

![Halaman permulaan layerling: "Cipta reka bentuk 3D baharu" di bahagian atas, reka bentuk anda serta panduan ringkas di bawahnya.](shot:start-page)

## Mencipta reka bentuk

Buka [layerling.com](https://layerling.com/). Pada halaman permulaan, klik {{ui:dashboard.createDesign}}. Editor akan dibuka dengan satah kerja kosong, iaitu grid tempat segala-galanya dibentuk.

Jika anda sudah mempunyai fail untuk disambung, gunakan {{ui:dashboard.importGeometry}}. Ini berfungsi untuk reka bentuk layerling (`.lyl`) serta fail STL, OBJ, 3MF, STEP, SVG, DXF, PNG atau JPG. Anda juga boleh menyeret fail daripada pengurus fail ke halaman mula.

Semua reka bentuk anda kemudiannya akan muncul pada halaman permulaan bersama gambar pratonton. Reka bentuk tersebut disimpan dalam storan pelayar anda dan disimpan secara automatik selepas setiap perubahan, jadi tiada butang simpan. **layerling tidak bertanggungjawab ke atas reka bentuk yang disimpan dalam pelayar.** Pelayar boleh mengalami kegagalan, atau kemas kini pelayar boleh menimbulkan masalah, oleh itu sandarkan reka bentuk anda dari semasa ke semasa menggunakan {{ui:dashboard.backupAll}} pada halaman permulaan, atau simpannya sebagai fail. Sandaran boleh dipulihkan semula dengan {{ui:dashboard.restoreBackup}}. Cara membungkus reka bentuk ke dalam fail dan berkongsinya dibincangkan dalam [Fail dan penyimpanan](chapter:files-and-saving). Jika anda mahukan peringatan, hidupkan {{ui:workspace.confirmTabClose}} dalam tetapan (ikon gear dalam baris tajuk): pelayar akan bertanya sebelum tab dengan reka bentuk yang terbuka ditutup atau dimuat semula. Tetapan ini berlaku untuk setiap reka bentuk dalam pelayar ini.

## Sekilas pandang editor

![Editor dengan kawasannya berlabel: reben di bahagian atas, kiub pandangan di sebelah kiri dengan bar pandangan di bawahnya, mesej status dan senarai objek di sebelahnya, serta sifat bentuk yang dipilih di sebelah kanan.](shot:editor-areas)

- **Di bahagian atas** ialah **reben**. Ia disusun mengikut tugasan: {{ui:editor.group.clipboard}}, {{ui:editor.group.history}}, {{ui:editor.group.shapes}}, {{ui:editor.group.visibility}}, {{ui:editor.group.combine}}, {{ui:editor.section.mirrorPattern}}, {{ui:editor.section.splitShape}}, {{ui:editor.section.edgesWalls}}, {{ui:editor.section.surface}}, {{ui:editor.group.arrange}}, {{ui:editor.group.print}} dan {{ui:editor.group.file}}; {{ui:editor.group.help}} terletak di atasnya dalam baris tajuk, manakala ikon rumah di sebelah tab membawa anda kembali ke halaman permulaan, dan butang tambah ({{ui:dashboard.createDesign}}) di sebelahnya terus memulakan reka bentuk baharu. Apabila tetingkap terlalu sempit untuk semua kumpulan, kumpulan yang paling jarang digunakan akan dilipat menjadi satu butang di bawah namanya, dengan anak panah kecil mengikut warna kumpulan tersebut tergantung di bawahnya: halakan tetikus atau ketik padanya, dan alatnya akan terbuka di bawahnya. {{ui:editor.group.history}} yang dilipat ialah pengecualian: butangnya ialah {{ui:editor.tool.undo}} itu sendiri, dan hanya anak panah di bawahnya yang membuka {{ui:editor.tool.redo}} dan alat selebihnya. Butang {{ui:editor.group.shapes}} mempunyai anak panah yang sama: letakkan tetikus di atasnya dan pustaka bentuk akan terbuka, kemudian tertutup semula sejurus selepas tetikus meninggalkannya, melainkan anda mengklik butang tersebut, bekerja dalam pustaka atau menyematkannya. Pin di penjuru kanan atas, di sebelah kiri kanta pembesar, mengekalkan semua kumpulan terbuka sebaliknya. Tudingkan tetikus pada sesuatu ikon untuk melihat namanya, termasuk ikon yang dikelabukan; {{ui:interactiveHelp.title}} (tanda soal di bawah {{ui:editor.group.help}}, atau Shift+F1) menerangkan mana-mana ikon dengan satu klik dan membawa anda ke bahagiannya dalam panduan ini. Di mana-mana sahaja anda melihat tanda soal kecil, contohnya dalam sifat bentuk, dalam pustaka bentuk atau dalam tetingkap alat, ia membawa terus ke bab yang sepadan dalam panduan ini. Ikon yang dikelabukan juga memberitahu apa yang sedang ditunggunya, seperti {{ui:editor.needs.oneBody}}, atau {{ui:editor.needs.locked}}. Tidak menemui sesuatu alat? Tekan [[Ctrl]]+[[K]] dan taip namanya; reka bentuk kosong mengingatkan anda tentang perkara ini di bahagian bawah paparan.
- **Di tengah-tengah** terletaknya satah kerja. Di sinilah anda meletakkan bentuk, menariknya menjadi bentuk yang diingini dan melihat hasilnya.
- **Di sebelah kanan** ialah **panel sifat** bagi bentuk yang dipilih: warna, dimensi, kedudukan dan apa-apa sahaja yang membentuk bentuk tersebut. Menaip nombor adalah lebih tepat daripada menyeret.
- **Di sebelah kiri** ialah **bar pandangan** dengan **kiub pandangan** di atasnya. Kedua-duanya menggerakkan anda di sekitar ruang reka bentuk; maklumat lanjut dalam [Pandangan dan satah kerja](chapter:view-and-workplane).
- **Di sebelah bar pandangan**, **senarai objek** dibuka ([[Ctrl]]+[[Shift]]+[[O]]), yang mengandungi setiap bentuk dalam reka bentuk. Maklumat lanjut dalam [Pilih dan susun](chapter:select-and-arrange).
- **Di bahagian kiri atas paparan**, **mesej status** muncul apabila layerling mempunyai sesuatu untuk diberitahu kepada anda, seperti apa yang dijangkakan oleh sesuatu alat daripada anda seterusnya. Apabila tiada apa-apa untuk diberitahu, mesej itu tidak dipaparkan. Selepas langkah seperti penyatuan, ia menyatakan secara ringkas apa yang telah dilakukan dan menawarkan {{ui:shortcuts.undo}}; {{ui:workspace.showStepNotices}} dalam tetapan mematikan mesej ini.
- **Tetingkap alat** terbuka di atas satah kerja apabila anda memulakan alat seperti filet, corak atau rongga. Seret tetingkap tersebut ke tepi melalui bar tajuknya jika ia menutupi sesuatu.
- **Di bahagian paling atas**, anda bertukar antara {{ui:editor.modeGeometry}} dan {{ui:editor.modeSketch}}, menamakan semula reka bentuk serta memilih bahasa dan skema warna.

## Butang di sekeliling ruang kerja

Tudingkan tetikus pada butang untuk melihat namanya. Jika anda tidak pasti fungsi sesuatu butang, klik {{ui:interactiveHelp.title}} dalam kawasan {{ui:editor.group.help}} ([[Shift]]+[[F1]]) dan kemudian klik butang tersebut. Berikut ialah butang yang paling kerap ditanya.

### Tampal

{{ui:editor.tool.paste}} ([[Ctrl]]+[[V]]) menambah apa yang anda salin menggunakan {{ui:editor.tool.copy}} ke dalam reka bentuk. {{ui:common.duplicate}} menyalin dan menampal dalam satu langkah. Tampalan meletakkan setiap bahagian sedikit di sebelah kedudukan asalnya. Bahagian yang datang dari program lain boleh mendarat jauh dari plat, dan untuk keadaan itu terdapat {{ui:workspace.pasteCentered}} dalam tetapan, di bawah {{ui:workspace.controls}}: tampalan kemudiannya akan menghimpunkan bahagian di tengah-tengah satah kerja dan menurunkannya ke atas satah tersebut. Untuk menampal di tempat tertentu, klik kanan di situ dan pilih {{ui:contextMenu.pasteHere}}, atau halakan penunjuk ke tempat tersebut dan tekan [[Ctrl]]+[[Shift]]+[[V]]. Bahagian-bahagian itu kemudiannya akan datang bersama dengan titik tengahnya berada di tempat tersebut dan berdiri di atas satah kerja. Apabila {{ui:inspector.snapGrid}} dihidupkan, kedua-duanya mengikut langkah grid: salinan bahagian yang terletak pada grid turut terletak pada grid.

### Padam

{{ui:common.delete}} ([[Del]]) membuang bentuk yang dipilih. {{ui:editor.tool.undo}} mengembalikannya semula.

### Nyahkumpul

{{ui:editor.tool.ungroup}} ([[Ctrl]]+[[Shift]]+[[G]]) meleraikan semula kumpulan yang dipilih menjadi bentuk-bentuk asalnya. Ia juga meleraikan jasad daripada lakaran yang mempunyai beberapa garisan luar berasingan menjadi satu jasad bagi setiap garisan luar, masing-masing dengan lakarannya sendiri.

### Tetapan ruang kerja

{{ui:editor.workspaceSettings}} membuka tetapan ruang kerja: unit, saiz plat, pencetak, grid, warna, cahaya dan banyak lagi. Maklumat lanjut dalam [Pandangan dan satah kerja](chapter:view-and-workplane).

### Tema

{{ui:common.theme}} di bahagian paling atas memilih rupa layerling: mengikut sistem anda, cerah, perak, gelap atau grafit.

### Namakan semula reka bentuk

= {{ui:dashboard.nameAndDescription}} membuka satu tetingkap untuk nama dan perihalan reka bentuk.

{{ui:editor.renameProject}}: ikon pensel di sebelah nama di bahagian paling atas. Taip nama baharu dan tekan [[Enter]]. Butang di sebelahnya, {{ui:dashboard.nameAndDescription}}, membuka satu tetingkap untuk kedua-duanya, nama dan keterangan.

### Nama reka bentuk

Nama reka bentuk ({{ui:confirm.projectName}}) terletak di bahagian paling atas. Klik padanya, taip, dan [[Enter]] menyimpan nama tersebut.

### Pilihan kebolehlihatan

{{ui:editor.visibilityOptions}}, anak panah di sebelah ikon mata, mengandungi perkara yang boleh anda tunjuk atau sembunyikan: senarai objek, semua yang telah anda sembunyikan, semua kecuali pilihan ({{ui:contextMenu.hideOthers}}), nota dan juluran cetakan. Maklumat lanjut dalam [Pilih dan susun](chapter:select-and-arrange).

### Sembunyikan yang dipilih

{{ui:editor.tool.hideSelected}} ([[Ctrl]]+[[H]]) menyembunyikan bentuk yang dipilih. Bentuk itu kekal dalam reka bentuk dan dalam senarai objek; {{ui:editor.visibilityOptions}} menunjukkannya semula.

### Cari arahan

{{ui:palette.open}}: taip apa yang anda cari, sama ada alat, bentuk atau tetapan, dan klik hasilnya.

### Sembunyikan bar pandangan

{{ui:camera.hide}} melipat bar pandangan di sebelah kiri supaya ruang kerja mendapat lebih banyak ruang; {{ui:camera.show}} memaparkannya semula.

### Grid Snap

{{ui:inspector.snapGrid}}, di bahagian bawah sifat, ialah langkah yang dipatuhi semasa menggerakkan dan mengubah saiz. Di sebelahnya, suis kecil **mm | in** menukar unit. Maklumat lanjut dalam [Pandangan dan satah kerja](chapter:view-and-workplane).

### Unit dan skala

Suis **mm | in** di sebelah {{ui:inspector.snapGrid}} menukar unit, grid plat dan langkah snap untuk reka bentuk ini. Apabila reka bentuk mengandungi blok binaan atau menggunakan unit **stud**, butang ketiga {{icon:BrickUnitIcon}} muncul di sebelahnya. Butang unit yang digunakan memaparkan skala yang anda pilih dalam tetapan (cm, m atau ft menggantikan mm atau in), dan tip alatnya memberikan skala penuh, contohnya 1:10 (sentimeter).

### Pengaki

Di bahagian bawah tetingkap: {{ui:dashboard.sponsor}} membawa ke halaman tempat anda boleh menyokong projek ini; {{ui:dashboard.userGuide}} membuka panduan ini; {{ui:dashboard.faq}} membuka halaman soalan lazimnya; {{ui:dashboard.forum}} membawa ke tempat untuk soalan, idea dan laporan pepijat (perbincangan di GitHub, dalam bahasa Jerman forum drucktipps3d); **Facebook** membawa ke kumpulan pengguna di sana; {{ui:editor.bugReport}} menghasilkan fail ZIP untuk laporan pepijat; **GitHub** membawa ke projek di GitHub, dan nombor versi membuka nota keluaran. Pautan ke maklumat penerbit dan dasar privasi adalah milik pihak yang mengendalikan salinan layerling yang anda gunakan. Di halaman mula, {{ui:dashboard.shortcutsLink}} membuka senarai pintasan papan kekunci, dan maklumat penerbit serta dasar privasi berada dalam baris kecil di bawah, di sebelah nota tanda dagangan. **Logos**, di sebelah **Facebook** pada halaman mula, membawa ke logo, sepanduk profil dan lencana untuk dimuat turun.

### Mod fokus

= Memberi lebih ruang untuk kerja dengan menyembunyikan baris tajuk dan pengaki; klik butang keluar pada bar fokus ringkas atau tekan [[Ctrl]]+[[Shift]]+[[F]] untuk kembali.

Pada skrin kecil, {{ui:focusMode.enter}} memberikan ruang baris tajuk dan pengaki kepada kerja anda: butang dengan dua anak panah yang menghala keluar di penjuru kanan atas, [[Ctrl]]+[[Shift]]+[[F]] atau carian arahan menghidupkannya. Reben bergerak ke atas dan paparan memanjang hingga ke pinggir tetingkap. Satu bar kecil di bawah reben mengekalkan ikon rumah untuk halaman permulaan, butang tambah untuk {{ui:dashboard.createDesign}}, tab {{ui:editor.modeGeometry}} dan {{ui:editor.modeSketch}}, kanta pembesar, tetapan dan butang dengan dua anak panah yang menghala ke dalam untuk menamatkan mod fokus; seret bar tersebut pada pemegangnya ke tempat lain, dan klik dua kali pada pemegangnya mengembalikannya ke tempat asal. layerling mengingati pilihan ini dalam pelayar ini, dan apabila pelayar memenuhi keseluruhan skrin (F11), ia bertukar ke mod fokus secara automatik.
Bar itu juga memaparkan nama reka bentuk; klik padanya untuk menamakan semula reka bentuk tanpa meninggalkan mod fokus.
Biarkan penunjuk tetikus di tepi bawah tetingkap untuk memunculkan pengaki di atas paparan; ia hilang semula sejurus selepas anda mengalihkannya.

### Pratonton dan persembahan

Untuk melihat model tanpa editor di sekelilingnya, [[Ctrl]]+[[Alt]]+[[P]] menghidupkan {{ui:viewMode.preview}}: reben, baris tajuk, pengaki, senarai objek, sifat dan bar kamera hilang, manakala satah kerja dengan gridnya dan kiub pandangan kekal. [[Ctrl]]+[[Alt]]+[[F]] menghidupkan {{ui:viewMode.presentation}}: hanya model yang tinggal, tanpa satah kerja dan pilihan, dan pelayar memenuhi skrin, untuk menunjukkan reka bentuk atau untuk tangkapan skrin yang bersih. Kekunci yang sama, [[Esc]] atau butang di kanan atas mengembalikan semuanya seperti asal; kedua-duanya juga ada dalam carian perintah. Ia juga berfungsi dalam lakaran yang terbuka: dalam pratonton anda terus melukis, dan [[Esc]] menamatkan garisan, alat dan pilihan dahulu, kemudian paparan; persembahan menunjukkan lukisan sahaja, untuk digerakkan dan dizum, tanpa meja putar. Dalam persembahan, [[T]] atau butang {{ui:viewMode.turntable}} memutar paparan perlahan-lahan mengelilingi model, untuk menunjukkannya atau untuk video skrin yang pendek; menyeret dengan tetikus menahannya. Dengan beberapa plat cetak, meja putar berpusing mengelilingi bahagian pada plat semasa, dan apabila keluar daripada persembahan, pandangan dan zum sebelumnya kembali. {{ui:viewMode.save}} di sebelahnya menjadikan satu pusingan penuh sebagai fail untuk dihantar, contohnya kepada pelanggan: video 12 saat, atau GIF bergerak yang dimainkan sendiri dalam banyak e-mel dan forum. Ia bermula dari sudut dan zum yang anda lihat, hanya menunjukkan model dan dinamakan mengikut reka bentuk; [[Esc]] membatalkannya. {{ui:viewMode.background}} memberikan persembahan warnanya sendiri supaya bahagian putih atau sangat cerah lebih jelas: salah satu warna sedia ada, mana-mana warna daripada medan warna atau nilai heksadesimal. Pilihan itu kekal untuk kali seterusnya dan digunakan dalam fail yang disimpan juga, manakala editor mengekalkan latar belakangnya; {{ui:viewMode.backgroundEditor}} membatalkannya. Lakaran ditunjukkan pada warna helaiannya. {{ui:viewMode.text}} meletakkan beberapa baris di satu sudut di sebelah model, contohnya namanya, pelanggan dan tarikh, dalam warna pilihan anda dan dengan atau tanpa kotak di belakangnya. Baris itu ada juga dalam fail yang disimpan. Ia milik reka bentuk dan dibawa bersama dalam fail `.lyl`, dan sesiapa yang menerima fail itu boleh membacanya. {{ui:viewMode.explode}} menjarakkan bahagian dengan peluncur dan menunjukkan cara ia dipasang: dengan {{ui:viewMode.explodeAll}} menjauhi bahagian tengah, atau di sepanjang X, Y atau Z. Di sepanjang satu paksi, bahagian pertama kekal di tempatnya dan yang lain menjauhinya mengikut susunan ia terletak di atas satu sama lain; untuk sebuah bekas, itu ialah Z, dengan papan litar, penutup dan skru di atasnya. Bahagian dalam himpunan bergerak berasingan, manakala kumpulan bergerak sebagai satu. Fail yang disimpan menunjukkan bahagian seperti yang ditetapkan peluncur. Reka bentuk tidak berubah, dan setiap persembahan bermula pada 0 %.

![Mod pratonton: hanya satah kerja dengan grid, kiub pandangan dan model yang tinggal, serta butang Tinggalkan pratonton di penjuru kanan atas.](shot:preview-mode)

## Bahagian pertama anda

Sebagai contoh, kita bina sebuah kiub berlubang.

1. Klik {{ui:editor.addShape}} dalam reben dan pilih {{ui:shape.box}}. Bentuk itu kini mengikut penunjuk tetikus anda. Klik pada satah kerja untuk meletakkannya.
2. Di sebelah kanan, tetapkan dimensinya, contohnya 40 mm panjang, 40 mm lebar dan 20 mm tinggi.
3. Letakkan {{ui:shape.cylinder}} di tengah-tengah dengan cara yang sama, berdiameter 14 mm dan setinggi 30 mm. Ia perlu lebih tinggi daripada kiub supaya dapat menembusinya sepenuhnya.
4. Pilih silinder itu dan klik {{ui:inspector.hole}} di sebelah kanan. Ia bertukar menjadi separa lutsinar: bentuk pejal itu kini menjadi alat yang membuang bahan.
5. Pilih kedua-dua bentuk dan klik {{ui:editor.tool.group}}. Kiub itu kini berlubang.

![Silinder itu ialah lubang dan terjulur keluar dari bahagian atas kiub.](shot:hole-before)

![Selepas dikumpulkan, kiub itu mempunyai lubang tembus.](shot:hole-after)

Beginilah cara lubang tembus, alur dan poket dibuat. Bab [Pejal dan lubang](chapter:solids-and-holes) menerangkannya secara terperinci.

## Baharu sejak lawatan terakhir anda

= Membuka senarai ciri baharu bagi setiap versi, yang terbaharu dahulu.

Apabila anda membuka layerling semula selepas sesuatu kemas kini, satu kad pada halaman permulaan menyenaraikan perkara yang telah ditambah sejak kali terakhir anda melawat: setiap versi sejak itu, dengan yang terbaharu di atas. Jika sudah lama tidak melawat, anda boleh menatal ke bawah di dalam kad tersebut. Di bawahnya, {{ui:whatsNew.earlier}} turut menambah versi-versi sebelum lawatan terakhir anda. Tutup kad ini dengan {{ui:whatsNew.dismiss}} dan ia tidak akan muncul lagi sehingga kemas kini seterusnya. {{ui:whatsNew.footerLink}} pada pengaki halaman permulaan menunjukkan penambahan terbaharu semula pada bila-bila masa. Dalam editor, butang {{ui:whatsNew.footerLink}} di sebelah {{ui:editor.guide}} di penjuru kanan atas, atau carian arahan, membuka senarai yang sama; ia kekal terbuka di sebelah reka bentuk anda sementara anda mencuba ciri baharu tersebut. Pelayar mengingati versi terakhir yang anda lihat, dan tiada maklumat tentang anda keluar daripadanya.

Kadangkala kad kedua muncul di atasnya: notis daripada pengarang layerling, contohnya mengenai waktu rehat apabila jawapan mungkin datang lebih perlahan. Ia hanya dipaparkan pada hari-hari yang dimaksudkan sahaja, dan {{ui:announcement.hide}} menutupnya. Sesetengahnya, seperti ucapan musim perayaan, kekal dipaparkan pada hari-hari pertama dan hanya boleh disembunyikan selepas itu.

Pada salinan layerling di komputer atau pelayan anda sendiri, notis "Kemas kini tersedia" mempunyai butang, {{ui:update.previewShow}}, yang menyenaraikan apa yang dibawa oleh kemas kini tersebut sebelum anda memasangnya. Senarai itu hanya diambil dari GitHub apabila anda menekan butang tersebut.

## Daripada reka bentuk kepada cetakan

Apabila bahagian anda siap, klik {{ui:editor.export}}, pilih STL atau 3MF dan muat turun fail tersebut. Bukanya dalam slicer anda, contohnya Bambu Studio, PrusaSlicer, OrcaSlicer atau Cura. Jika anda memilih pencetak anda dalam tetapan, anda boleh melihat semasa membina sama ada bahagian tersebut muat pada plat cetakan. Maklumat lanjut dalam [Percetakan](chapter:printing).

> **Petua:** Jika anda datang daripada Tinkercad, anda akan cepat membiasakan diri: plat, bentuk, pejal dan lubang, kumpulan, jajar dan cermin berfungsi hampir sama. Yang baharu kebanyakannya ialah serong dan filet, penggeronggaan, ulir dan lakaran. Reka bentuk Tinkercad anda sendiri juga boleh dibawa masuk, lihat [Fail, penyimpanan dan perkongsian](chapter:files-and-saving).
