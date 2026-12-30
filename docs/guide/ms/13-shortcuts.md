---
title: Pintasan papan kekunci
summary: Semua kekunci sepintas lalu, diambil terus daripada program supaya senarai ini sentiasa tepat.
---

Pintasan berfungsi selagi satah kerja mempunyai fokus. Semasa anda menaip dalam sesuatu medan, pintasan tidak akan mengganggu. Pada Mac, [[Cmd]] terpakai di mana sahaja [[Ctrl]] disenaraikan di sini. Kekunci membawa nama pada papan kekunci bahasa anda. Sesuatu huruf merujuk kepada huruf pada papan kekunci anda; pada papan kekunci skrip lain (Cyrillic, Yunani, Arab, Ibrani), kekunci pada kedudukan huruf Latin tersebut akan diambil kira.

Dalam editor, {{ui:editor.keyboardShortcuts}} di kawasan {{ui:editor.group.help}} membuka senarai yang sama sebagai tetingkap. Butang pencetak dalam tetingkap itu ({{ui:shortcuts.print}}) mencetak senarai tersebut secara berasingan, hitam di atas putih, kesemua senarai pada satu muka helaian A4 atau Letter dalam tiga lajur, untuk disimpan sebagai rujukan pantas; dialog cetak pelayar juga menawarkan pilihan untuk menyimpannya sebagai PDF.

Kotak di bahagian atas tetingkap membuat carian dalam senarai: ia hanya mengekalkan pintasan yang ayat, kumpulan atau kekuncinya mengandungi setiap perkataan yang anda taip, jadi "fillet" atau "ctrl+z" hanya memaparkan baris tersebut. Huruf besar dan tanda diakritik tidak diambil kira, dan satu huruf atau digit sahaja akan mencari kekunci tersebut serta perkataan yang bermula dengannya. Tanda X di hujung kotak akan mengosongkannya; apabila kotak kosong, keseluruhan senarai dipaparkan semula. Butang pencetak mencetak apa yang dipaparkan dalam tetingkap, jadi selepas carian ia hanya mencetak pintasan yang ditemui.

![Tetingkap pintasan papan kekunci dalam editor.](shot:shortcuts)

## Carian arahan

Tidak menjumpai sesuatu alat? Tekan [[Ctrl]]+[[K]] atau klik ikon kanta pembesar di kawasan {{ui:editor.group.help}}, kemudian taip apa yang anda cari: alat ("fillet", "mirror"), bentuk ("cylinder") atau arahan ("export", "undo"). Gerakkan pilihan menggunakan kekunci anak panah dan tekan [[Enter]], atau klik entri tersebut.

![Carian arahan, dibuka di atas penyunting.](shot:command-search)

- Carian memahami perkataan bahasa Inggeris dan bahasa Jerman secara sama rata serta mengabaikan huruf besar dan umlaut: "aushoehlen" menemui {{ui:editor.tool.hollow}}. Carian berfungsi dalam setiap skrip: sesuatu nama ditemui sebagaimana ia dipaparkan dalam bahasa antara muka ("円柱" dalam bahasa Jepun). Huruf lebar penuh dan separuh lebar, katakana dan hiragana, serta tanda diakritik dikira sebagai sama.
- Setiap entri menunjukkan kekunci yang menjalankan fungsi yang sama dan kumpulan reben tempat ia berada, supaya anda tahu di mana letaknya.
- Entri yang dikelabukan tidak boleh dijalankan buat masa ini, kebiasaannya kerana tiada apa-apa yang dipilih. Ia kekal dalam senarai supaya carian masih memberitahu anda di mana alat itu berada.
- Nama sesuatu bentuk akan menambah bentuk tersebut ke satah kerja, sama seperti mengkliknya dalam menu bentuk.
- Dengan medan yang kosong, carian menyenaraikan arahan yang terakhir anda gunakan di bahagian atas.
- Nama sesuatu jasad dalam reka bentuk anda akan menemui jasad tersebut dan memilihnya, yang sangat membantu dalam reka bentuk yang mempunyai banyak bahagian. Jasad hanya muncul apabila anda mula menaip.
- Bentuk tersuai yang anda simpan juga boleh ditemui melalui namanya apabila anda menaip, dan satu klik memasukkannya ke dalam reka bentuk sama seperti dalam panel bentuk.
- Ia juga berfungsi dalam mod lakaran, dengan alat lakaran.

Panduan yang sedang anda baca ini juga mempunyai kotak carian di bahagian atas setiap halaman: taip satu atau dua perkataan dan ia menyenaraikan bahagian yang mengandungi kesemuanya, dengan perkataan yang sepadan ditandakan. Klik satu hasil, atau tekan [[Enter]] untuk hasil pertama, untuk terus melompat ke sana. Halaman yang dibuka menandakan setiap tempat perkataan anda muncul dan menatal ke kemunculan pertama dalam bahagian itu; [[Esc]] atau klik pada tanda tersebut akan memadamkannya. Perkataan dalam tanda petikan dicari sebagai frasa tepat: "lengkok bulatan" hanya menyenaraikan bahagian yang perkataan-perkataan ini berada bersebelahan dalam susunan ini, dan satu perkataan tunggal dalam tanda petikan hanya ditemui sebagai perkataan penuh, bukan sebagai sebahagian daripada perkataan yang lebih panjang. Panduan ini ditulis dalam Bahasa Inggeris British; carian juga menerima ejaan Amerika, jadi "color" menemui "colour" dan "center" menemui "centre".

## Kekunci anda sendiri

Mana-mana arahan daripada carian arahan boleh ditetapkan pada kekunci anda sendiri: alat yang sentiasa anda gunakan, sesuatu bentuk, {{ui:editor.tool.centerOnWorkplane}} atau {{ui:palette.openShapes}}.

1. Buka {{ui:editor.keyboardShortcuts}} dan klik {{ui:customKeys.add}} di bawah {{ui:customKeys.title}} di bahagian atas tetingkap.
2. Taip beberapa huruf arahan tersebut dan klik padanya, atau tekan [[Enter]] untuk pilihan pertama.
3. Tekan kekunci yang anda mahu, secara bersendirian atau bersama [[Ctrl]], [[Alt]] atau [[Shift]]. Huruf, digit dan F1 hingga F12 boleh menerima arahan.

Kekunci yang sudah digunakan oleh editor, yang disimpan oleh pelayar untuk kegunaannya sendiri (seperti [[Ctrl]]+[[W]]) atau salah satu kekunci anda sendiri akan ditolak, dan tetingkap akan menyatakan fungsinya. Klik kekunci dalam senarai untuk menukarnya, X di sebelahnya untuk membuangnya, atau {{ui:customKeys.removeAll}} untuk memulakan semula.

- Kekunci tersebut menjalankan arahan sama seperti carian arahan. Jika ia tidak boleh dijalankan buat masa ini, kebiasaannya kerana tiada apa-apa yang dipilih, bar status akan memaklumkannya.
- Untuk panel kawalan dengan tombol putar atau kekunci makro, terdapat langkah kecil sebagai arahan: taip "putar", "gerakkan" atau "paparan". Arahan ini memutar pilihan mengelilingi X, Y atau Z sebanyak 1° atau 45° dari kedudukan semasanya, menggerakkannya satu langkah grid sepanjang paksi, atau memutar dan menganjak paparan sementara pilihan dikekalkan. Satu tekanan ialah satu langkah.
- Kekunci anda dipaparkan di sebelah arahannya dalam carian arahan dan pada senarai yang dicetak.
- Ia kekal dalam pelayar ini, seperti tema. Kekunci untuk alat lakaran berfungsi dalam mod lakaran, manakala kekunci untuk editor 3D berfungsi di luar mod tersebut.
- Semasa anda menaip dalam sesuatu medan, kekunci anda tidak akan mengganggu sama seperti pintasan yang lain.

## Bantuan Interaktif

= Klik mana-mana butang, medan atau pemegang untuk melihat penerangan ringkas dan membuka bahagiannya dalam panduan ([[Shift]]+[[F1]]).

Tidak pasti di mana hendak membaca tentang sesuatu butang atau medan? Biarkan program membawa anda ke sana. Klik tanda soal di kawasan {{ui:editor.group.help}}, atau tekan [[Shift]]+[[F1]]. Penunjuk akan bertukar menjadi tanda soal, dan apa sahaja yang berada di bawahnya akan digariskan.

- Klik pada butang, medan, suis, pemegang, kumpulan reben atau bar tajuk tetingkap. Ia **tidak** akan melakukan tindakan biasanya. Sebaliknya, satu tetingkap kecil akan dibuka dengan nama elemen, ringkasan pendek bahagian panduan ini yang menerangkannya, sehingga dua tempat lain yang menyebutnya, serta {{ui:interactiveHelp.open}}.
- Bantuan ini adalah tentang elemen yang anda tunjukkan, bukan tentang keseluruhan tetingkap di sekelilingnya. Elemen yang tidak mempunyai namanya sendiri akan menggunakan nama terdekat di sekelilingnya; di dalam tetingkap, ia akan merujuk kepada tanda soal tetingkap tersebut.
- {{ui:interactiveHelp.open}} membuka panduan pada bahagian tersebut dalam tab baharu. Di sana bahagian tersebut digariskan dengan warna, dari tajuk hingga ke penghujungnya, supaya anda nampak di mana ia bermula dan berakhir.
- Jika panduan tidak menyatakan apa-apa tentang elemen tersebut, tetingkap akan memaklumkannya dan menawarkan {{ui:interactiveHelp.search}}.
- [[Esc]], atau klik tanda soal sekali lagi, akan keluar daripada mod ini. Pada skrin sentuh tiada fungsi apungan: ketikan pada elemen akan membuka tetingkap tersebut serta-merta.
- Tetingkap {{ui:whatsNew.footerLink}} boleh digunakan seperti biasa semasa mod ini aktif: anda boleh menatalnya, membuka pautannya dan menutupnya. [[Esc]] menutup tetingkap itu dahulu, kemudian barulah keluar daripada mod.

Tetingkap ini boleh digerakkan melalui bar tajuknya seperti tetingkap yang lain. Program mencari bahagian tersebut berdasarkan nama elemen - label pada butang, nama medan - kerana panduan ini menulis setiap butang sebagaimana ia dipanggil dalam program. Ia mencarinya menggunakan carian yang sama seperti kotak di bahagian atas setiap halaman panduan, dalam bahasa yang sedang anda gunakan, dan berjalan sepenuhnya dalam pelayar anda.

{{shortcuts}}
