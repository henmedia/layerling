---
title: Persediaan untuk cetakan 3D
summary: Memilih pencetak anda sendiri, menerima amaran apabila sesuatu tidak muat, dan meletakkan bahagian pada arah yang betul.
---

## Memilih pencetak anda

Buka tetapan (ikon gear pada baris tajuk, {{ui:editor.workspaceSettings}}) dan tukar ke bahagian {{ui:workspace.workplane}}. Di bawah {{ui:workspace.printer}}, anda boleh memilih pencetak anda daripada senarai lebih 230 model biasa, termasuk Bambu Lab, Prusa, Creality, Anycubic, Elegoo dan banyak lagi.

![Tetapan satah kerja dengan pencetak yang telah dipilih. Plat cetakan dan ketinggian cetakan maksimum diambil daripada profil slicer.](shot:settings-workplane)

Tiga perkara akan berlaku:

- Satah kerja mengikut saiz plat cetakan.
- Di penjuru satah kerja akan muncul nama pencetak dan isi padu binaannya. Jika tulisan itu mengganggu paparan, matikannya melalui {{ui:workspace.showPlateLabels}} di bawah {{ui:workspace.workplane}}; perkara yang sama berlaku untuk nama reka bentuk di bahagian kiri hadapan. Dengan Bambu Lab H2D, H2D Pro, H2C atau X2D, plat turut melorekkan jalur yang hanya dicapai oleh satu daripada dua muncung.
- layerling **memberi amaran** apabila sesuatu tidak muat. Untuk menyimpan bahagian di sebelah plat tanpa mesej, matikan {{ui:workspace.warnBedOverhang}} di bawah {{ui:workspace.workplane}}; eksport tetap memberi amaran. {{ui:status.bedOverhangOff}} dalam mesej itu melakukan perkara yang sama.

Kebanyakan profil pencetak berasal daripada OrcaSlicer. Jika anda lebih suka bekerja tanpa pencetak, pilih {{ui:workspace.printerNone}}. Anda juga boleh menetapkan saiz satah kerja secara manual.

Pencetak delta seperti keluaran FLSun atau SeeMeCNC, atau Anycubic Predator, mencetak di atas plat bulat. Dengan pencetak jenis ini, satah kerja juga berbentuk bulat dengan lebar yang sama seperti plat, dan sesuatu jasad dikira terlalu besar sebaik sahaja ia melepasi birai. Jasad bulat diukur mengikut garis bentuknya sendiri, bukan kotak di sekelilingnya, jadi silinder yang hampir selebar plat masih boleh dimuatkan.

## Apabila sesuatu tidak muat

Jasad yang terkeluar melepasi tepi plat cetakan akan ditandakan. Satu mesej akan memberitahu anda sisi mana yang terjulur dan sebanyak mana. Perkara yang sama berlaku jika bahagian tersebut **terlalu tinggi**: ketinggian dikira dari jasad yang paling rendah, sama seperti cara slicer meletakkan model di atas plat.

![Kotak ini lebih lebar daripada plat cetakan Bambu Lab A1 mini. Mesej di bahagian bawah menyatakan sebanyak mana ia melepasi had.](shot:printer-overhang)

Amaran ini tidak menghalang anda daripada meneruskan kerja. Ia sekadar petunjuk supaya anda tidak hanya menyedari bahagian itu terlalu besar setelah membukanya dalam slicer. Bahagian yang terlalu besar selalunya boleh dibahagikan: potongkannya kepada dua dengan {{ui:editor.tool.split}} dan cetak kedua-dua belah secara berasingan.

Butang {{ui:status.bedOverhangMove}} dalam mesej meletakkan semula badan yang terkeluar di tepi ke atas plat, di sekeliling semua yang lain; [[Ctrl+Z]] membatalkannya.

Jika anda sengaja meletakkan bahagian di tepi plat, klik pangkah kecil pada mesej tersebut. Amaran itu akan hilang khusus untuk jasad-jasad berkenaan sahaja. Sebaik sahaja salah satu daripadanya muat semula dan anda mengalihkannya keluar kemudian, atau jasad lain terkeluar, mesej itu akan muncul kembali. Jasad tersembunyi tidak pernah dikira, jadi menyembunyikan bahagian yang diletakkan di tepi juga berkesan.

## Meletakkan bahagian pada arah yang betul

Cara sesuatu bahagian diletakkan di atas plat menentukan kekuatan dan rupanya. Dua alat dalam bahagian {{ui:editor.group.arrange}} dapat membantu:

- {{ui:editor.tool.layFlat}}: klik satu muka dan bahagian itu akan diletakkan dengan sisi tersebut menghadap ke bawah. Arah cetakan terbaik dalam satu klik.
- {{ui:editor.tool.dropToWorkplane}} ([[D]]): meletakkan bahagian di atas satah kerja apabila ia terapung di udara.

Beberapa panduan asas untuk menentukan arah:

- Letakkan muka rata yang besar menghadap ke bawah. Ia melekat dengan paling baik.
- Letakkan bahagian panjang yang menanggung beban supaya lapisan cetakan tidak berserenjang dengan arah beban. Garis lapisan ialah arah yang paling lemah.
- Elakkan juraian yang lebih curam daripada 45°, atau berikan sokongan dalam slicer.

## Mengesan juraian

Dalam menu di sebelah ikon mata ({{ui:editor.visibilityOptions}}), **Paparkan overhang** mengaktifkan paparan juraian. Setiap muka yang menghala ke bawah lebih curam daripada 45° akan berlorek merah dan putih — di situlah pencetak memerlukan sokongan. Bahagian yang terletak di atas plat kekal bersih tanpa lorekan. Dengan ini anda dapat melihat semasa mereka bentuk sama ada sfera, gerbang atau lubang mendatar boleh dicetak tanpa sokongan; [lubang titisan air](chapter:threads-and-mechanics) direka khas untuk tujuan tersebut. Pusingkan bahagian atau baringkannya pada muka lain dengan {{ui:editor.tool.layFlat}}, dan lorekan akan mengikutinya serta-merta.

Tahap kecuraman yang mampu dicetak oleh pencetak anda ditetapkan dalam tetapan di bawah {{ui:workspace.appearance}}: daripada 30° (berhati-hati) hingga 70° (untuk pencetak dengan penyejukan bahagian yang baik). Muka yang berada di dalam jasad lain atau terletak di atasnya mungkin masih berlorek, tetapi ia tidak dikira dalam angka di bawah paparan atau dalam semakan cetakan: ia akan dicetak sebagai bahagian dalam jasad tersebut.

## Rusuk sokongan untuk bahagian condong

Bahagian yang dicetak condong pada satu tepi, katakan pada sudut 45°, selalunya tidak memerlukan sokongan kerana muka-mukanya cukup curam. Namun ia berdiri di atas tepi yang nipis dan boleh tumbang. {{ui:supportRib.title}} menahannya: satu rusuk nipis berdiri di bawah muka bawahnya dengan sedikit ruang kelegaan, di atas tapak bujur, dan jambatan-jambatan kecil memegang bahagian itu padanya. Pusingkan bahagian ke tepinya dahulu dan biarkan ia berdiri di atas plat.

![Plat yang dicetak berdiri pada sudut 45°, ditahan oleh tulang rusuk sokongan di bawah muka bawahnya.](shot:support-rib)

1. Pilih bahagian tersebut dan klik {{ui:supportRib.title}} dalam kumpulan {{ui:editor.section.splitShape}} pada reben, klik kanan bahagian itu, atau carinya dengan [[Ctrl]]+[[K]].
2. Klik muka bawah tempat rusuk patut berdiri. Muka itu mesti menghadap ke bawah, bercerun antara 15° hingga 75° dan sampai ke plat; rusuk akan berdiri lurus mengikut muka ke bawah dari titik klik anda. Jika tepi bawah bahagian itu dibulatkan atau diserongkan, muka tersebut boleh berhenti sehingga 3 mm di atas plat: klik muka rata di atas lengkungan itu.
3. Tetapkan {{ui:supportRib.nozzle}}, {{ui:supportRib.layerHeight}} dan {{ui:supportRib.firstLayer}} mengikut tetapan slicer anda. Rusuk mempunyai ketebalan dua garisan muncung dan jarak ke bahagian ialah separuh garisan; setiap jambatan selebar satu garisan dan setinggi tepat satu lapisan serta terletak pada satu lapisan cetakan, jadi slicer mencetaknya sebagai satu garisan nipis yang mudah dipatahkan dengan kemas. {{ui:supportRib.height}} menentukan sejauh mana rusuk naik ke atas muka (separuh jalan pada mulanya), manakala {{ui:supportRib.bridgeSpacing}} menentukan jarak antara jambatan dalam unit lapisan penuh.
4. Di bawah {{ui:supportRib.more}}, ketebalan, jarak kelegaan, lebar jambatan dan ketebalan tapak boleh ditetapkan secara manual (sebelum itu ia mengikut saiz muncung dan lapisan), begitu juga lebar tapak serta lengkungan di tempat rusuk bertemu tapak dan di bahagian atasnya. Dengan nilai {{ui:supportRib.bridgeGap}} melebihi 0, jambatan tidak lagi masuk ke dalam bahagian tetapi berhenti pada jarak tersebut sebelum menyentuhnya, diukur pada lapisan: slicer kemudian mencetak setiap satunya sebagai laluan berasingan, yang menahan bahagian melalui himpitan garisannya dan tanggal tanpa meninggalkan kesan (separuh garisan, iaitu 0.2 mm bagi muncung 0.4 mm, ialah permulaan yang baik). Besarkan {{ui:supportRib.gap}} bersamanya supaya jambatan masih merentasi sebahagian ruang itu.
5. {{ui:supportRib.apply}} akan menambah rusuk tersebut. Dengan {{ui:supportRib.bundle}} (aktif secara lalai), rusuk dan bahagian digabungkan: kedua-duanya bergerak bersama dan dihantar ke slicer sebagai dua jasad bersebelahan yang disambungkan oleh jambatan semasa cetakan.

Rusuk ini ialah jasad jejaring: untuk mengubahnya, padamkannya dan buat semula. Setiap penggunaan menghasilkan satu rusuk; untuk memilih permukaan lain sebelum menciptanya, klik {{ui:supportRib.repick}}, dan untuk lebih banyak rusuk buka alat itu semula atau ulangi rusuk tersebut dengan {{ui:editor.tool.array}}. Rusuk tidak boleh bertembung dengan bahagian di mana-mana tempat, dan bahagian itu mesti berdiri di atas plat — jika tidak, tetingkap akan menyatakan sebabnya. Tetapan anda disimpan dalam pelayar ini untuk rusuk seterusnya.

{{ui:clearance.title}} dan {{ui:printCheck.title}} mengenali rusuk ini: hakikat bahawa jambatannya masuk ke dalam bahagian, serta rusuk dan jambatannya nipis dan terletak setinggi satu lapisan merentasi ruang kelegaan, sememangnya disengajakan dan tidak akan dilaporkan. Rusuk yang dibuat menggunakan layerling 1.148.0 belum mempunyai tanda ini; buat semula dan semakan akan mengecualikannya.

## Ketebalan dinding, kelegaan dan serongan

- Dinding hendaklah sekurang-kurangnya selebar dua garisan penyemperitan, iaitu 0.8 mm dengan muncung 0.4 mm. Bahagian yang kukuh memerlukan 1.2 hingga 2 mm.
- Di tempat dua bahagian dimasukkan antara satu sama lain, anda memerlukan kelegaan: biasanya 0.2 hingga 0.4 mm, bergantung pada pencetak. Buat sepasang ujian kecil sebelum mencetak bahagian yang besar.
- Ramai pengguna menyerongkan sedikit tepi bawah yang terletak di atas plat. Ini mengelakkan lapisan pertama daripada melebar ("kaki gajah" / *elephant foot*).

## Kelonggaran pencetak anda: ujian padanan

Setiap pencetak menghasilkan lubang yang sedikit lebih kecil dan pin yang sedikit lebih tebal daripada ukuran yang dilukis, masing-masing dengan perbezaan tersendiri, jadi kelegaan yang diperlukan antara dua bahagian cetakan pada mulanya hanyalah anggaran. Sebaliknya, ukur sekali sahaja. Dalam tetapan di bawah {{ui:workspace.workplane}}, {{ui:workspace.fitTestMake}} meletakkan ujian padanan di atas plat: sekeping plat bersaiz 60 × 20 × 4 mm dengan tujuh lubang untuk satu pin 5 mm, setiap satu dilukis 5 mm ditambah dua kali ganda 0.05, 0.10, 0.15, 0.20, 0.25, 0.30 atau 0.40 mm dengan nilai timbul di sebelahnya, serta pin 5 mm itu sendiri yang berdiri di sebelah plat dengan serongan kecil di bahagian atas. Ia terbina daripada bentuk biasa, jadi ia dicetak bersama bahagian lain pada plat tanpa memerlukan sokongan.

![{{ui:fitTest.name}}](shot:tool-fit-test)

Pada pencetak yang platnya bergerak ke hadapan dan ke belakang, pin yang tinggi dan nipis boleh bergoyang sehingga tertanggal atau menjadi beralun di pangkalnya, walaupun menggunakan *brim*. Tandakan {{ui:workspace.fitTestBase}} sebelum anda membuat ujian padanan: pin tersebut kemudiannya akan berdiri di atas tapak kecil 10 mm yang mencengkam plat cetakan. Ia tidak menyentuh soket tapak itu secara langsung, sebaliknya terletak di atas tonjolan kecil di lantainya; selepas dicetak, bengkokkan pin ke depan dan ke belakang untuk mematahkannya.

Cetak mengikut kedudukannya, kemudian masukkan pin — bahagian hujung berserong dahulu — ke dalam lubang bermula daripada yang paling ketat. **Lubang paling ketat di mana pin masih boleh diputar** menunjukkan nilai kelonggaran pencetak anda. Taipkan nombornya di bawah {{ui:workspace.printerPlay}}, atau klik nilai tersebut di bawah medan input. Nilai kelonggaran ini dikira bagi setiap sisi dalam unit milimeter, dan pelayar menyimpannya untuk setiap reka bentuk; medan kosong bermakna belum diukur.
Jika anda mempunyai beberapa pencetak, pilih pencetak yang digunakan di bawah {{ui:workspace.printer}} terlebih dahulu: setiap pencetak menyimpan nilai kelonggaran tersendiri, dan penggunaan baharu akan bermula daripada nilai kelonggaran pencetak yang ditetapkan pada reka bentuk tersebut. Pencetak yang belum mempunyai nilai akan menggunakan nilai kelonggaran yang ditetapkan semasa tiada pencetak dipilih.

Selepas itu, penggunaan baharu akan bermula daripada nilai kelonggaran ini dan bukannya nilai terbina dalam: {{ui:lid.gap}} dan {{ui:lid.hingePinPlay}} dalam alat {{ui:editor.tool.lid}}, kelegaan bagi {{ui:shape.dovetail}}, {{ui:shape.profileBar}}, {{ui:shape.snapFit}}, {{ui:shape.bearing}}, {{ui:shape.egg}}, {{ui:shape.foldingHandle}}, {{ui:shape.frenchCleat}}, {{ui:shape.drawerCabinet}} dan {{ui:shape.energyChain}} baharu serta bagi {{ui:prop.uChannelLid}} saluran U, {{ui:prop.clearance}} bagi nat atau lubang berbenang baharu — iaitu dua kali ganda nilai kelonggaran kerana ia merupakan ruang merentasi keseluruhan diameter — serta {{ui:clearance.threshold}} dalam {{ui:editor.tool.clearance}}. Perkara yang sama terpakai pada {{ui:split.connectorClearance}} bagi semua penyambung dalam {{ui:editor.tool.split}}. {{ui:jigsaw.play}} dalam {{ui:editor.tool.jigsaw}} juga bermula daripadanya. Begitu juga {{ui:adapter.joinGap}} dalam {{ui:editor.tool.adapter}} dan {{ui:lightLetters.clearance}} dalam {{ui:shape.lightLetters}}. {{ui:cutOut.clearance}} dalam {{ui:editor.tool.hollow}} dengan dinding {{ui:shell.direction.outward}} juga bermula daripadanya. Selagi medan tersebut masih memegang nilai itu, label "{{ui:printerPlay.fromFitTest}}" di sebelahnya menunjukkan asal nombor berkenaan. Engsel yang dicetak sekali gus di tempatnya serta sendi alat {{ui:editor.tool.flexi}} mengekalkan nilai 0.4 mm: kerana dicetak sebagai satu kepingan, ruang antaranya juga mesti kekal terbuka antara lapisan, iaitu perkara yang tidak diukur oleh pin yang dicetak berasingan. Ruang untuk menekan masuk magnet (kecuali magnet bagi {{ui:editor.tool.split}}) atau kekunci Gridfinity, serta ruang untuk soket atau papan litar siap beli, turut mengekalkan nilai tersendiri. Jasad yang sedia ada dalam reka bentuk tidak pernah berubah, begitu juga reka bentuk yang anda buka.

## Menyemak saiz di atas kertas

Bahagian yang perlu dipadankan dengan sesuatu — kipas, papan litar, susunan lubang skru — boleh disemak dengan pantas di atas kertas sebelum anda mencetaknya dalam 3D. Sehelai kertas hanya mengambil masa beberapa saat; cetakan ujian memakan masa dan filamen, dan jika ada ukuran yang tersasar, ia perlu dicetak semula.

1. Pilih bahagian tersebut, klik {{ui:editor.export}} dan pilih format **2D**, kemudian PDF.
2. Di bawah {{ui:export.drawing.paper}}, pilih saiz kertas dalam pencetak anda, sama ada A4, A3, US Letter atau US Tabloid. Lukisan yang lebih besar akan dibahagikan merentasi beberapa helaian kertas.
3. Cetak pada skala 100 % atau "saiz sebenar" (*actual size*), jangan sekali-kali pilih "muat ke halaman" (*fit to page*).
4. Ukur satu ukuran keseluruhan pada helaian kertas dengan pembaris. Apabila ia sepadan dengan nombor di sebelahnya, cetakan itu berada pada saiz sebenar: letakkan komponen sebenar di atasnya.

Perkara yang tidak dapat ditunjukkan oleh kertas ialah sisihan pencetak anda: plastik mengecut sedikit dan lubang terhasil lebih ketat. Ujian padanan di atas menunjukkan perkara itu. Maklumat lanjut tentang lukisan terdapat dalam [Fail, penyimpanan dan perkongsian](chapter:files-and-saving).

## Menyemak cetakan

{{ui:editor.tool.printCheck}}, di sebelah {{ui:editor.tool.clearance}} dalam {{ui:editor.group.print}}, memeriksa objek yang dipilih, atau semua objek yang kelihatan jika tiada apa-apa yang dipilih, dan memaparkan dalam satu tetingkap perkara yang boleh menyebabkan masalah semasa mencetak. Setiap satu daripada lima barisnya berwarna hijau jika tiada masalah ditemui, dan berwarna jingga beserta butiran masalah serta lokasinya jika ada:

- **{{ui:printCheck.thin.title}}**: bahagian yang lebih nipis daripada dua garisan muncung — 0.8 mm bagi muncung 0.4 mm. Slicer akan mengabaikan dinding sedemikian atau mencetaknya sebagai satu garisan yang lemah. Pilih muncung anda di bawah {{ui:printCheck.nozzle}} di bahagian atas tetingkap (0.2 hingga 0.8 dengan satu klik, atau nilai lain dalam medan input). Bahagian nipis akan diwarnakan merah dengan grid halus pada jasad, dan baris tersebut menyatakan bahagian yang paling nipis serta keluasan permukaan yang terlalu nipis. Kawasan lebih kecil daripada 1 mm² dan tepi tajam, seperti hujung baji, dikecualikan.
- **{{ui:printCheck.floating.title}}**: jasad, atau bahagian berasingan daripadanya, yang tidak menyentuh plat mahupun bahagian lain (dalam julat 0.05 mm). Ia akan dicetak di udara. Bahagian yang terletak di atas bahagian lain yang berdiri di plat tidak menjadi masalah. Bahagian yang terletak sepenuhnya di bawah satah kerja juga disenaraikan di sini: tiada apa-apa daripadanya dicetak.
- **{{ui:printCheck.contact.title}}**: bahagian di atas plat yang lapisan pertamanya terlalu kecil berbanding ketinggiannya, seperti sfera atau kon yang berdiri di hujungnya. Ia boleh tertanggal semasa dicetak. Semakan ini memberi amaran di bawah 0.5 mm² keluasan tapak, diukur 0.1 mm di atas plat, bagi setiap milimeter ketinggian: sfera sentiasa berada di bawah nilai itu, manakala kubus 10 mm mempunyai nilai 10.
- **{{ui:printCheck.overhang.title}}**: angka yang sama seperti **Paparkan overhang**, pada sudut yang ditetapkan di sana.
- **{{ui:printCheck.openMesh.title}}**: jejaring yang diimport dengan tepi terbuka, atau tepi yang dikongsi oleh tiga muka atau lebih. Slicer terpaksa meneka di mana bahagian dalam jejaring sedemikian.
  Jika bukaan itu kecil atau celah rata yang kecil, {{ui:printCheck.openMesh.closeHoles}} menutupnya dalam satu langkah buat asal dan menyemak bahawa jaringan tertutup; bukaan besar kekal terbuka.

![Dulang yang dinding kanannya hanya setebal 0.6 mm: Semakan cetakan mewarnakannya merah dan menyatakannya dalam tetingkap.](shot:print-check)

{{ui:printCheck.show}} pada sesuatu baris mengarahkan kamera ke lokasi tersebut; ia memilih bahagian terapung, bahagian yang bertapak terlalu kecil dan jejaring terbuka, manakala untuk juraian ia menghidupkan **Paparkan overhang**. Selagi sesuatu penemuan kelihatan, butangnya bertulis {{ui:printCheck.hide}} dan satu klik menyembunyikannya semula, jadi anda boleh melihat satu penemuan sahaja. Dinding nipis kelihatan sejak awal. Apabila tetingkap ditutup, **Paparkan overhang** kembali hidup atau mati seperti sebelumnya (jika anda menukarnya secara manual sementara itu, ia kekal begitu). Jasad yang bertindih disemak sebagai satu gabungan, sama seperti cara slicer menggabungkannya. Jika anda mengubah reka bentuk semasa tetingkap dibuka, ia memaparkan {{ui:printCheck.stale}}; klik padanya atau {{ui:printCheck.checkAgain}}. [[Esc]] menutup tetingkap. Tiada apa-apa dalam reka bentuk berubah. AI menjalankan semakan yang sama menggunakan `layerling_check_print`. Tetingkap ini hanya menyemak, ia tidak mencetak atau menyimpan apa-apa: untuk mencetak, eksport reka bentuk untuk slicer anda dengan {{ui:editor.export}} dalam {{ui:editor.group.file}}. {{ui:printCheck.openExport}} dalam tetingkap akan menutup semakan dan membuka eksport.

### Analisis cetakan dan paparan lapisan

{{ui:editor.tool.layerCheck}}, di sebelah {{ui:editor.tool.printCheck}}, melangkah setapak lebih jauh: ia memotong objek yang dipilih (atau semua objek yang kelihatan) kepada lapisan-lapisan yang dicetak oleh pencetak anda dan membandingkan setiap lapisan dengan lapisan di bawahnya sekaligus. Anda tidak perlu menyelak lapisan demi lapisan untuk mencari masalah: tetingkap ini menyenaraikan **dapatan**nya — masalah (merah) dahulu, diikuti petunjuk (kuning), dari bawah ke atas. Setiap baris menyatakan lokasi dan tahap keseriusannya, contohnya "Lapisan 83–97 (16.6–19.4 mm): Juraian 62°, 1.4 cm²", serta cara yang dapat membantu. Lapisan berturut-turut dengan masalah yang sama di tempat yang sama digabungkan menjadi satu dapatan.

![Analisis cetakan bagi sebiji bola.](shot:layer-view)

Sebelum memeriksa lapisan, ia menyemak keseluruhan model: bahagian yang menembusi plat cetakan ({{ui:finding.kind.inBed}}; lapisan di bawah satah kerja tidak dikira), bahagian yang terapung di atasnya, jejaring yang tidak tertutup, dan bahagian yang lebih besar daripada pencetak yang dipilih dalam tetapan. Kemudian, lapisan demi lapisan: {{ui:finding.kind.unsupported}} (bahagian yang bermula tanpa apa-apa di bawahnya, seperti lengan huruf T), {{ui:finding.kind.overhang}} (petunjuk bermula dari 45°, masalah bermula dari 60° daripada garis tegak), {{ui:finding.kind.bridge}} (petunjuk bagi rentangan bermula 10 mm), {{ui:finding.kind.thinWall}} (kurang daripada dua garisan muncung), {{ui:finding.kind.smallIsland}} (bahagian berasingan di bawah 2 mm² yang berterusan sepanjang 2 mm atau lebih) dan {{ui:finding.kind.adhesion}}. Pilih {{ui:layerCheck.layerHeight}} dan {{ui:layerCheck.nozzle}} di bahagian atas; had-hadnya terdapat di bawah {{ui:layerCheck.advanced}}. Kawasan di bawah 0.05 mm², seperti hujung tajam atau lapisan terakhir, tidak dinilai. Semakan berjalan di latar belakang dengan bar kemajuan; {{ui:layerCheck.stop}} menghentikannya serta-merta.

Klik pada satu dapatan: **paparan lapisan** terbuka pada lapisan pertama yang terlibat, kamera bergerak ke lokasi itu, kawasan tersebut diwarnakan merah atau kuning pada lapisan berkenaan, dan lapisan di bawahnya kekal kelihatan. Peluncur berdiri tegak di sebelah profil keratan rentas mengikut ketinggian; tanda di sisinya menunjukkan lokasi dapatan, dan satu klik padanya terus melompat ke sana. Pada peluncur, [[↑]], [[↓]], [[←]] dan [[→]] menggerakkan satu lapisan, [[Page Up]] dan [[Page Down]] sepuluh lapisan, [[Home]] dan [[End]] ke hujung awal atau akhir, [[Space]] memainkan animasi, [[N]] pergi ke dapatan seterusnya dan [[Shift+N]] ke dapatan sebelumnya. {{ui:layerCheck.view.mode}} memaparkan {{ui:layerCheck.view.mode.upTo}}, {{ui:layerCheck.view.mode.only}} atau {{ui:layerCheck.view.mode.range}}; lapisan yang belum dicetak boleh dipaparkan sebagai bayang samar. Apabila layerling mempunyai alat bagi dapatan tersebut, satu butang akan membukanya: {{ui:finding.action.dropToPlate}}, {{ui:finding.action.layFlat}} atau {{ui:finding.action.supportRib}}. Selepas sebarang perubahan, senarai ditandakan sebagai lapuk sehingga anda mengklik {{ui:layerCheck.checkAgain}}. Menutup tetingkap mengembalikan kamera ke kedudukan asal. Ini bukan pratonton slicer: sokongan, isian dalam (*infill*) dan masa cetakan datang daripada slicer anda.

## Apabila anda sudah bersedia

Pilih {{ui:editor.export}} dan kemudian **STL** atau **3MF**. STL ialah format yang paling ringkas. 3MF mengekalkan nama dan warna setiap jasad individu dan oleh itu sangat berguna apabila anda mencetak dalam beberapa warna. Tetingkap eksport juga menganggarkan berapa gram dan meter filamen yang diperlukan oleh bahagian tersebut dengan dinding dan isian dalam (serta menunjukkan berat padu di bawahnya). Maklumat lanjut dalam [Fail, penyimpanan dan perkongsian](chapter:files-and-saving).
