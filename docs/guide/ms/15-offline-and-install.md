---
title: Memasang sebagai aplikasi, bekerja di luar talian dan pengehosan kendiri
summary: Jalankan layerling seperti program biasa, walaupun tanpa rangkaian, dan cara menjalankannya pada komputer anda sendiri.
---

## Memasang sebagai aplikasi

layerling boleh dipasang seperti program biasa. Ia kemudian mendapat ikon dan tetingkapnya sendiri, tanpa bar alamat. Selepas lawatan pertama, ia boleh dimulakan walaupun **tanpa internet**. Reka bentuk anda kekal pada komputer anda. Memasangnya amat berbaloi: aplikasi bermula dengan lebih pantas kerana tidak perlu dimuatkan semula setiap kali, ia berfungsi tanpa internet, dan ia meringankan beban pelayan. Anda tidak kehilangan apa-apa, kerana layerling masih akan memberitahu anda apabila versi baharu keluar. Ini juga melindungi reka bentuk anda: Safari pada Mac serta pada iPhone dan iPad memadamkan data tersimpan bagi laman web yang tidak dilawati selama tujuh hari, tetapi tidak bagi aplikasi yang dipasang.

Kali pertama, layerling menyimpan salinan luar taliannya (kira-kira 100 MB) di latar belakang. Sebaik sahaja selesai, satu kad di bahagian kanan bawah memaparkan {{ui:offlineReady.title}}. Tunggu kad ini muncul sebelum anda memutuskan sambungan buat kali pertama. Daripada bahasa antara muka, salinan luar talian mengandungi bahasa Inggeris dan bahasa yang anda gunakan di sini; pilih bahasa lain sekali semasa anda bersambung, dan ia juga berfungsi di luar talian.

Pada halaman mula, satu petunjuk dengan {{ui:installHint.install}} akan muncul jika pelayar anda menyokongnya. Jika tidak:

- **Chrome dan Edge:** Klik ikon pasang di sebelah kanan bar alamat, atau pilih "Install as app" dalam menu pelayar.
- **Safari pada Mac:** Menu "File", kemudian "Add to Dock".
- **Safari pada iPhone dan iPad:** Ikon kongsi, kemudian "Add to Home Screen".
- **Firefox:** Pada Windows, bermula versi 143, klik ikon “Add tab to taskbar” di sebelah kanan bar alamat; tetingkap peribadi tidak mempunyai ikon ini. Reka bentuk anda kekal seperti sedia ada. Pada platform lain, layerling masih bermula di luar talian dalam tab.

Anda boleh menutup petunjuk pada halaman mula dengan {{ui:installHint.dismiss}}. Memulakan aplikasi yang dipasang buat kali kedua dalam Chrome atau Edge akan membawa tetingkap yang terbuka ke hadapan dan bukannya membuka tetingkap baharu.

Pada komputer, layerling yang dipasang dalam Chrome atau Edge juga berdaftar sebagai program untuk fail `.lyl`: klik dua kali pada reka bentuk dalam pengurus fail akan membukanya dalam layerling, dan [[Ctrl]]+[[S]] menyimpan semula ke dalam fail tersebut. Perkara yang sama berlaku untuk fail `.stl` dan `.3mf`, yang dibuka sebagai reka bentuk baharu, seperti dengan {{ui:dashboard.importGeometry}} pada halaman mula. Untuk menjadikan layerling sebagai program lalai bagi fail tersebut, pilihnya di bawah "Open with" dan tetapkan supaya sistem sentiasa menggunakannya. Pada Android ini tidak berfungsi kerana pelayar di sana tidak menawarkan perkaitan fail untuk aplikasi web yang dipasang; buka reka bentuk dengan {{ui:dashboard.importGeometry}} pada halaman mula.

## Kemas kini

Apabila versi yang lebih baharu tersedia, layerling menunjukkannya pada halaman mula. Melalui {{ui:dashboard.updateBannerLink}}, anda boleh membaca perkara yang telah berubah. Nombor versi terletak di bahagian kanan bawah. Di layerling.com anda akan mendapat versi baharu selepas memuat semula halaman. Salinan yang dijalankan pada komputer anda sendiri memaparkan {{ui:dashboard.updateBannerLocalLink}} sebagai ganti: tutup tetingkap "layerling server" dan mulakan layerling semula dengan "Start layerling", dan ia akan memuat turun kemas kini itu dengan sendiri.

Di layerling.com dan pada pelayan web lain, halaman yang terbuka mengesan kemas kini dengan sendirinya. Ia menyemak versi pelayan sekali-sekala, apabila anda kembali ke tab tersebut, dan serta-merta jika fail program yang diperlukannya telah tiada. Apabila sesuatu yang baharu telah dipasang dalam masa yang sama, satu kad di bahagian kanan bawah akan memberitahu anda dan menyenaraikan ciri baharu. {{ui:newVersion.reload}} menulis reka bentuk yang sedang dibuka ke dalam pelayar terlebih dahulu dan kemudian memuatkan semula halaman; reka bentuk anda kembali seperti keadaan terakhir anda tinggalkannya. {{ui:newVersion.later}} menahan kad tersebut selama 15 minit. Muat semula segera: halaman yang kekal pada versi lama mungkin memuatkan bahagian versi baharu yang tidak serasi. Kad yang sama muncul apabila perkara itu sudah berlaku: pekerja CAD, yang hanya dimuatkan apabila anda mula memerlukannya, menyatakan versi binaannya, dan jika ia tidak sepadan dengan halaman itu sendiri - selepas kemas kini, atau dengan salinan tersimpan bagi versi lama - kad tersebut meminta muat semula sebelum kedua-duanya tersalah faham antara satu sama lain.

Apabila layerling dibuka dalam beberapa tab, tab-tab ini saling memantau antara satu sama lain: jika tab lain sudah menjalankan versi yang lebih baharu, satu nota di bahagian bawah tab lama meminta anda memuatkannya semula. Dan jika reka bentuk yang sama dibuka dalam dua tab, kedua-duanya memberi amaran kepada anda, kerana ia menyimpan secara automatik dan akan menulis ganti satu sama lain. Jika anda membuka layerling dalam satu lagi tab semasa satu tab sudah dibuka, tab baharu akan mencadangkan untuk meneruskan dalam tab lama dan menawarkan untuk menutup dirinya sendiri. Jika anda sengaja mahukan dua tab, contohnya untuk meletakkan dua reka bentuk bersebelahan, klik {{ui:tabs.keepHere}} di situ. Panduan ini juga dibuka dalam tabnya sendiri: semasa layerling terbuka di sebelahnya, butangnya di bahagian kanan atas berbunyi "Kembali ke editor" dan menutup panduan ini dan bukannya membuka editor buat kali kedua.

## Bahasa dan penampilan

Anda memilih bahasa di bahagian kanan atas, daripada senarai bahasa. Skema warna di sebelahnya menawarkan {{ui:theme.short.system}} (mengikut sistem pengendalian), {{ui:theme.short.light}}, {{ui:theme.short.silver}}, {{ui:theme.short.dark}} dan {{ui:theme.short.graphite}}, iaitu kelabu gelap neutral.

Jika anda hanya perlukan beberapa, {{ui:common.languageChoose}} di hujung senarai hanya mengekalkan yang anda tandakan; {{ui:common.languageShowAll}} membawa semuanya kembali.

## Menjalankannya sendiri

layerling ialah perisian bebas (AGPL-3.0) dan boleh dijalankan pada komputer atau pelayan anda sendiri, contohnya di bengkel, kelab atau sekolah. Terdapat beberapa cara yang diterangkan dalam [README di GitHub](https://github.com/henmedia/layerling/blob/main/README.md#getting-started):

- **Mula pantas pada Windows:** Satu baris arahan dalam PowerShell memasang segala-galanya dan meletakkan pintasan pada desktop. Apabila layerling sudah berjalan, klik dua kali lagi tidak akan memulakan pelayan kedua dan hanya membuka halaman tersebut.
- **Docker:** Untuk peranti NAS dan pelayan rumah, tanpa memerlukan Node.js dipasang. Setiap keluaran disertakan sebagai imej siap sedia `henmedia/layerling` di Docker Hub (juga `ghcr.io/henmedia/layerling`) untuk amd64 dan arm64; `docker run -d -p 3000:3000 -v layerling-thumbnails:/app/.codex/project-thumbnails henmedia/layerling:latest` memulakannya, dan pada NAS anda mencarinya dalam registri pengurus kontena. Volum `layerling-thumbnails` mengekalkan gambar pratonton halaman mula merentasi kemas kini; tanpanya, pratonton tersebut akan hilang setiap kali kontena dicipta semula sehingga anda membuka reka bentuk berkenaan.
- **Eksport statik:** Hasilnya ialah fail biasa yang boleh disampaikan oleh mana-mana pelayan web. Fail ini mesti diletakkan di akar sesuatu alamat (`https://layerling.example.com/` atau `http://192.168.0.5:8080/`), bukan dalam subfolder dan bukan dibuka terus daripada cakera; fail README menyediakan langkah-langkahnya. Dengan folder `store` yang boleh ditulis bersebelahan `index.html` serta PHP pada pelayan, ia juga menjadi storan kongsi untuk reka bentuk.

Jambatan MCP untuk pembantu AI hanya wujud dalam pelayan pembangunan, atau dalam salinan yang anda hos sendiri yang mengaktifkannya, lihat [Membina dengan AI](chapter:ai-with-mcp).

## Menggunakan layerling di sekolah dan bilik darjah

layerling tidak memerlukan akaun dan pendaftaran, jadi sesebuah kelas boleh terus bermula di dalam pelayar atau dalam aplikasi luar talian yang dipasang. Kod kelas terbina dalam, log masuk pelajar atau senarai semak penyiapan tutorial sengaja tidak disertakan dalam layerling, namun tetapan dan pilihan pelayannya meliputi persediaan bilik darjah yang biasa:

- **Kawalan yang biasa digunakan dan bar alat yang terfokus:** {{ui:workspace.classicLook}} menyediakan satah kerja putih, grid milimeter, garisan tepi dan pencahayaan atas yang biasa dilihat dalam Tinkercad, manakala {{ui:workspace.selectBeforeMoving}} mengelakkan seretan secara tidak sengaja. Untuk kelas yang lebih muda, {{ui:workspace.simpleMode}} (pautan yang berakhir dengan `?mode=simple`, atau `LAYERLING_SIMPLE_MODE=always` pada pelayan) mengecilkan reben dan pustaka bentuk kepada alat teras sahaja, membesarkan butang serta membuang pautan luar daripada halaman mula. Pada pelayan yang dihoskan sendiri, `LAYERLING_EDITOR_PROFILE` boleh menyesuaikan alat reben tertentu dan nilai lalai mengikut kelas.
- **Reka bentuk permulaan dan arahan pelajaran:** Satu fail `.lyl` bukan sahaja membawa badan 3D dan sejarahnya, malah turut menyimpan [nota](chapter:measuring-and-notes) yang disematkan pada satah kerja atau pada bahagian serta [{{ui:editor.attachments}}](chapter:files-and-saving) (lembaran kerja sebagai `.md`, `.txt`, imej atau PDF). Edarkan fail `.lyl` permulaan separa untuk dibuka oleh pelajar, atau letakkannya di dalam folder pelayan kongsi supaya pelajar memilih {{ui:dashboard.openCopy}} agar setiap orang bekerja dalam salinan sendiri tanpa mengubah templat asal.
- **Storan berpusat pada rangkaian atau pelayan sekolah:** Pada komputer makmal kongsi yang storan pelayarnya ditetapkan semula atau pelajar bertukar tempat duduk, jalankan layerling dengan `LAYERLING_SHARED_PROJECTS_DIR` dan `LAYERLING_NEW_DESIGNS_ON_SERVER=always` (lihat [`docs/docker`](https://github.com/henmedia/layerling/blob/main/docs/docker/README.md)) supaya {{ui:dashboard.newOnServer}} kekal terkunci hidup dan setiap reka bentuk disimpan sebagai fail `.lyl` pada pelayan.
- **Folder berasingan bagi setiap pelajar dan semakan guru:** Pada LAN bilik darjah yang dipercayai, subfolder mengikut kelas atau pelajar di dalam folder pelayan kongsi membolehkan guru membuka mana-mana reka bentuk terus daripada halaman mula apabila seseorang memerlukan bantuan. Jika pelajar perlu daftar masuk dan hanya melihat fail mereka sendiri, letakkan proksi songsang pengesahan (HTTP Basic Auth atau SSO sekolah seperti Authelia, oauth2-proxy atau Cloudflare Access) di hadapan layerling dan tetapkan `LAYERLING_USER_HEADER`: setiap pelajar mendapat folder `.users/<user>/` yang terasing, manakala guru boleh memeriksa, menyalin masuk atau membuka mana-mana fail `.users/<user>/*.lyl` daripada direktori pelayan.
- **Akses guru:** Tetapkan `LAYERLING_TEACHERS` kepada nama log masuk guru, dipisahkan dengan koma (contohnya `LAYERLING_TEACHERS=guru@sekolah.my`). Tab pelayan mereka kemudian menunjukkan folder {{ui:shared.studentsFolder}} dengan folder setiap pelajar, baca sahaja: membuka reka bentuk pelajar membuat salinan dalam folder guru sendiri, dan fail pelajar kekal seperti asal.
- **Alat kelas yang sedia digunakan:** [classling](https://github.com/ProggroP/classling) ialah projek bebas (AGPL-3.0), bukan sebahagian daripada layerling dan belum kami uji. Guru mencipta kelas dengan kod, pelajar log masuk dengan kod kelas dan nama panggilan tanpa e-mel, dan guru mengedarkan reka bentuk permulaan serta melihat hasil kerja semua orang. Ia berjalan pada pengehosan PHP biasa di hadapan eksport layerling yang tidak diubah dan menggunakan `LAYERLING_USER_HEADER` dan `LAYERLING_TEACHERS`.

## Bantuan dan maklum balas

- Dalam editor, kawasan {{ui:editor.group.help}} mengandungi {{ui:editor.guide}} dengan langkah paling penting serta gambaran keseluruhan [pintasan papan kekunci](chapter:shortcuts). Setiap bahagian dalam panduan ringkas mempunyai tanda soal yang membawa ke bab yang sepadan di sini. Di bahagian atas panduan ringkas, {{ui:guide.fullGuide}} membuka panduan ini; carian arahan ([[Ctrl]]+[[K]]) juga boleh mencarinya.

![Panduan ringkas dalam editor. Video oleh orang lain disenaraikan di bahagian atas, dan setiap bahagian mempunyai tanda soal.](shot:quick-guide)

- Soalan, cadangan dan laporan pepijat amat dialu-alukan di [forum](https://forum.drucktipps3d.de/forum/board/127-layerling/) dan di [GitHub](https://github.com/henmedia/layerling/discussions).
- Perkara yang berubah dalam setiap versi terdapat dalam nota keluaran, yang boleh anda temui di bahagian bawah halaman mula dan editor.
