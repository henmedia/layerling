---
title: Soalan lazim
summary: Jawapan ringkas bagi perkara yang paling kerap ditanya tentang penyimpanan, model besar, fillet, AI dan pencetakan, setiap satunya dengan pautan ke penjelasan penuh.
contents: questions
---

Setiap jawapan adalah ringkas dan diakhiri dengan bahagian dalam panduan ini yang menjelaskannya secara terperinci. Kotak carian di bahagian atas mencari soalan mengikut mana-mana perkataan di dalamnya.

## Penyimpanan dan sandaran

### Di manakah reka bentuk saya disimpan, dan adakah terdapat awan?

Di dalam pelayar pada komputer anda sendiri. Tiada akaun dan tiada awan, dan tiada apa yang dimuat naik; setiap perubahan disimpan sendiri. Sesiapa yang menjalankan layerling pada pelayan mereka sendiri juga boleh menyimpan reka bentuk dalam folder kongsi di sana.

Lagi: [Tempat reka bentuk anda disimpan](chapter:files-and-saving#where-your-designs-live)

### Reka bentuk saya telah hilang. Apa yang berlaku?

Reka bentuk disimpan dalam satu pelayar pada satu komputer. Ia akan hilang apabila data pelayar untuk halaman tersebut dibersihkan, dan ia tidak dipaparkan dalam pelayar lain atau pada komputer lain. Chrome berbuat begitu setiap kali semua tetingkapnya ditutup, termasuk aplikasi yang dipasang, jika ia ditetapkan untuk memadam data tapak semasa ditutup; matikannya di `chrome://settings/content/siteData`. Tema dan tetapan lain juga kembali kepada lalai. Safari pada Mac, iPhone dan iPad memadamkan data halaman selepas tujuh hari tanpa lawatan, melainkan layerling dipasang sebagai aplikasi. Jika anda mempunyai sandaran, {{ui:dashboard.restoreBackup}} pada halaman mula mengembalikan reka bentuk bersama folder dan gambarnya. Jika kad reka bentuk masih ada tetapi kandungannya tiada, layerling tidak membukanya secara kosong, jadi tiada apa yang disimpan menindihnya; kembalikannya dengan {{ui:dashboard.restoreBackup}} atau {{ui:backups.title}}. Jika reka bentuk kehilangan kandungannya, {{ui:dashboard.backupAll}} menamakannya sebelum membuat backup, dan folder backup dibiarkan seperti sedia ada, supaya backup lebih lama yang masih memegangnya tidak ditulis ganti.

Lagi: [Reka bentuk anda, sandaran anda](chapter:files-and-saving#your-designs-your-backup)

### Bagaimanakah cara membuat sandaran semua sekali, termasuk secara automatik ke dalam folder?

{{ui:dashboard.backupAll}} pada halaman mula membungkus semua reka bentuk ke dalam satu fail ZIP. Selain itu, layerling menyimpan versi terdahulu bagi setiap reka bentuk secara automatik, dan dalam Chrome serta Edge ia boleh menulis setiap satunya ke dalam folder yang anda pilih sebagai fail .lyl. Versi yang disimpan dalam pelayar akan hilang apabila data pelayar dipadamkan, jadi ia tidak menggantikan fail ZIP atau folder tersebut.

Lagi: [Versi terdahulu](chapter:files-and-saving#earlier-versions)

### Mengapakah pelayar mengatakan folder sandaran saya mengandungi fail sistem?

Mesej itu datang daripada pelayar, bukan daripada layerling, dan tidak bermakna ada sesuatu yang tidak kena dengan fail anda. Chrome dan Edge tidak membuka folder Muat Turun, Dokumen dan Desktop itu sendiri kepada mana-mana halaman web, walau apa pun kandungannya. Cipta satu folder di dalamnya, contohnya "layerling backups" dalam Muat Turun, dan pilih folder itu di bawah {{ui:backups.folder}}. Folder pada pemacu lain atau yang disegerakkan ke awan adalah lebih selamat kerana ia kekal walaupun pemacu rosak.

Lagi: [Versi terdahulu](chapter:files-and-saving#earlier-versions)

### Bagaimanakah cara membuat sandaran ke dalam folder pada iPhone atau iPad?

Pada iPhone atau iPad, {{ui:dashboard.backupAll}} menghantar fail ZIP ke menu kongsi. Pilih "Save to Files" (Simpan ke Fail) di situ dan pilih satu folder, contohnya pada iPad atau dalam iCloud Drive. Jika proses pembungkusan mengambil masa lebih lama, ketik pada {{ui:status.backupShareNow}} dalam mesej untuk membuka menu tersebut, kerana Safari memerlukan ketikan baharu untuknya. Jika anda menutup menu tanpa menyimpan, mesej itu menawarkan {{ui:status.saveAsDownload}}. Sebagai muat turun, Safari akan bertanya "Do you want to download … on layerling.com?"; ini bermaksud memuat turun dari layerling.com.

Lagi: [Membuat sandaran dan memindahkan fail](chapter:files-and-saving#backing-up-and-passing-on)

### Fail daripada Dropbox tiada dalam layerling pada iPad. Apa yang perlu dilakukan?

layerling hanya melihat apa yang dipaparkan oleh aplikasi Files, kerana tetingkap fail pada iPad ialah tetingkap sistem. Jika folder atau fail tiada di situ walaupun aplikasi Dropbox memaparkannya, buka Dropbox pada iPad, pergi ke Account → Settings → Files dan pilih “Convert all to classic integration”. Kemudian buka Files dan lihat Dropbox semula.

Lagi: [Membuat sandaran dan memindahkan fail](chapter:files-and-saving#backing-up-and-passing-on)

### Fail ZIP sandaran yang manakah perlu saya simpan?

Setiap fail ZIP daripada {{ui:dashboard.backupAll}} mengandungi semua reka bentuk pelayar ini pada waktu tersebut, bersama folder dan bentuk tersuai anda, jadi yang paling baharu sahaja sudah memadai untuk mengembalikan segala-galanya. Fail ZIP yang lebih lama hanya diperlukan untuk reka bentuk yang telah anda padamkan selepas itu atau untuk keadaan reka bentuk yang lebih lama. Menyimpan beberapa salinan terkini dan satu bagi setiap bulan sudah mencukupi.

Lagi: [Membuat sandaran dan memindahkan fail](chapter:files-and-saving#backing-up-and-passing-on)

### Bagaimanakah cara membawa reka bentuk ke komputer atau pelayar lain?

Simpannya sebagai fail .lyl daripada tetingkap eksport dan buka fail itu pada komputer lain dari halaman mula. Untuk semua reka bentuk sekaligus, gunakan {{ui:dashboard.backupAll}} di sini dan {{ui:dashboard.restoreBackup}} di sana; reka bentuk yang sedia ada tidak akan ditambah dua kali. Jika sandaran mempunyai versi yang lebih baharu bagi reka bentuk yang sudah ada, anda akan ditanya: {{ui:backupDiffers.replace}} atau {{ui:backupDiffers.copy}}. Dengan cara itu dua komputer kekal selaras: {{ui:dashboard.backupAll}} pada satu komputer, {{ui:dashboard.restoreBackup}} pada komputer yang satu lagi.

Lagi: [Membuat sandaran dan memindahkan fail](chapter:files-and-saving#backing-up-and-passing-on)

### Apakah yang berlaku apabila saya membersihkan data pelayar?

Reka bentuk yang disimpan dalam pelayar tersebut akan dipadamkan, begitu juga versi terdahulu yang disimpan oleh layerling di sana. Fail ZIP daripada {{ui:dashboard.backupAll}}, fail .lyl anda dan folder sandaran pada cakera anda tidak disentuh. Buat sandaran dahulu, baru bersihkan.

Lagi: [Reka bentuk anda, sandaran anda](chapter:files-and-saving#your-designs-your-backup)

### Tetapan saya tidak kekal untuk reka bentuk baharu. Apa perlu saya buat?

Perubahan dalam tetingkap tetapan terpakai pada reka bentuk yang terbuka. Supaya setiap reka bentuk baharu, dan setiap fail STL atau 3MF yang anda buka, bermula dengannya, tekan {{ui:workspace.makeDefault}} di bahagian bawah tetingkap tetapan; butang itu kemudian menunjukkan {{ui:workspace.defaultSaved}}. {{ui:inspector.saveDefaults}} dalam sifat sesuatu bentuk hanya menyimpan saiz, tetapan dan warna jenis bentuk itu. Fail .lyl membawa tetapannya sendiri; {{ui:workspace.useMyDefault}} memberi reka bentuk sebegitu tetapan anda. Di layerling.com, lalai disimpan dalam storan pelayar, jadi mengosongkan data pelayar, juga semasa ditutup, akan membuangnya.

Lagi: [Tetingkap tetapan](chapter:view-and-workplane#tetingkap-tetapan)

### Bagaimana saya guna semula bahagian dalam reka bentuk lain?

Bahagian yang mahu dimasukkan ke dalam banyak reka bentuk disimpan dalam {{ui:myShapes.title}}: pilih bahagian itu, buka pustaka bentuk dan klik {{ui:myShapes.saveSelection}}. Selepas itu, masukkannya ke mana-mana reka bentuk dengan satu klik atau seretan. Jika bahagian yang dipilih patut menjadi reka bentuk tersendiri sebagai permulaan sesuatu yang baharu, gunakan {{ui:newFromSelection.command}} (atau [[Shift]]/[[Ctrl]]+klik pada butang tambah); anda boleh mengekalkan reka bentuk yang terbuka tanpa perubahan, membuang bahagian yang disalin daripadanya atau membuka reka bentuk baharu serta-merta.

Lagi: [Bentuk tersuai](chapter:shapes#bentuk-tersuai), [Reka bentuk baharu daripada pilihan](chapter:shapes#reka-bentuk-baharu-daripada-pilihan)

### Bagaimanakah cara kembali ke keadaan yang lebih awal?

Buat asal mengundurkan langkah demi langkah. Paparan sejarah menunjukkan setiap langkah dengan peluncur tanpa mengubah reka bentuk, dan boleh mencipta reka bentuk baharu daripada mana-mana langkah tersebut. Untuk keadaan daripada awal hari ini atau minggu lepas, senarai versi terdahulu membuka versi lama sebagai reka bentuk baharu dan membiarkan reka bentuk semasa seperti sedia ada.

Lagi: [Melihat ke belakang: paparan sejarah](chapter:select-and-arrange#looking-back-the-history-view) dan [Versi terdahulu](chapter:files-and-saving#earlier-versions)

### Bolehkah STL dan 3MF terus masuk ke dalam folder projek saya? Dan bagaimanakah cara mendapatkan muat turun semula?

Dalam Chrome dan Edge, eksport pertama bagi sesuatu reka bentuk akan bertanya tempat untuk disimpan, dan eksport seterusnya menulis terus ke dalam fail yang sama tanpa bertanya. Reka bentuk itu sendiri (LYL) berfungsi dengan cara yang sama, dan [[Ctrl]]+[[S]] menyimpan semula ke dalam failnya. Firefox dan Safari sentiasa memuat turun; dalam tetapan pelayar, anda boleh menetapkannya supaya bertanya tempat menyimpan setiap fail. Jika anda mahukan muat turun setiap kali, hidupkan dalam tetapan {{ui:workspace.stlAsDownload}} untuk STL dan 3MF, dan {{ui:workspace.lylAsDownload}} untuk reka bentuk.

Lagi: [Mengeksport](chapter:files-and-saving#exporting) dan [Membuat sandaran dan memindahkan fail](chapter:files-and-saving#backing-up-and-passing-on)

### Dialog simpan tertutup dan tiada fail terhasil. Mengapa?

Pelayar melaporkan dialog yang tidak dapat digunakannya dengan cara yang sama seperti dialog yang anda batalkan, dan fail yang disekat oleh pengimbas virus juga tidak dapat ditulis. Mesej di bahagian atas kemudian menawarkan {{ui:status.saveAsDownload}}, yang meletakkan fail tersebut ke dalam folder muat turun anda. Untuk melangkau dialog itu selama-lamanya, hidupkan {{ui:workspace.lylAsDownload}} dan {{ui:workspace.stlAsDownload}} dalam tetapan.

Lagi: [Membuat sandaran dan memindahkan fail](chapter:files-and-saving#backing-up-and-passing-on)

## Pemasangan dan kemas kini

### Adakah terdapat aplikasi untuk dimuat turun?

layerling dipasang terus daripada pelayar: ia kemudiannya mempunyai ikon dan tetingkapnya sendiri serta boleh dimulakan tanpa rangkaian. Tiada pemasang untuk dimuat turun, dan tidak akan ada untuk Windows, macOS, iOS, iPadOS, Linux atau mana-mana sistem lain: versi pelayar sudah berjalan pada hampir semua platform, versi untuk setiap sistem perlu dibina semula pada setiap kemas kini dan melibatkan kos, manakala aplikasi untuk peranti Apple hanya boleh dibina pada perkakasan Apple. Versi sedemikian tidak membawa sebarang kelebihan dari segi prestasi, keselamatan atau apa-apa lagi; sebaliknya, ia hanya menambah beban kerana setiap satunya perlu menyertakan pelayan webnya sendiri. Versi asal hanya terdapat di layerling.com. **Jangan muat turun atau jalankan pemasang "layerling" untuk mana-mana sistem daripada mana-mana laman lain:** ia bukan daripada layerling dan mungkin mengandungi perisian hasad. Untuk langkah selamat, sentiasa dapatkan layerling hanya daripada layerling.com. Untuk menjalankan salinan anda sendiri, terdapat permulaan pantas untuk Windows, satu untuk Mac dan imej Docker.

Lagi: [Memasang sebagai aplikasi](chapter:offline-and-install#installing-as-an-app) dan [Menjalankannya sendiri](chapter:offline-and-install#running-it-yourself)

### Adakah layerling berfungsi tanpa internet?

Ya, selepas lawatan pertama ia boleh dimulakan tanpa rangkaian, dan paling baik dipasang sebagai aplikasi — sebaik sahaja salinan luar talian disimpan di latar belakang, kernel CAD turut disimpan pada komputer anda. Hanya set aksara Jepun dan Cina serta gambar panduan diambil apabila diperlukan. Daripada bahasa antara muka, salinan luar talian mengandungi bahasa Inggeris dan bahasa yang anda gunakan di sini; pilih bahasa lain sekali semasa anda bersambung, dan ia juga berfungsi di luar talian.

Lagi: [Memasang sebagai aplikasi](chapter:offline-and-install#installing-as-an-app)

### Bagaimanakah cara mendapatkan kemas kini?

Secara automatik. Halaman yang terbuka akan mengesan versi baharu dan memaparkan kad dengan perkara baharu; {{ui:newVersion.reload}} menyimpan reka bentuk yang terbuka terlebih dahulu dan kemudian memuatkan versi baharu. Halaman mula juga memaparkan versi yang lebih baharu.

Lagi: [Kemas kini](chapter:offline-and-install#updates)

### Bagaimanakah saya menjalankan layerling pada komputer atau pelayan sendiri?

Terdapat mula pantas satu baris untuk Windows dan Mac, imej Docker sedia guna (`henmedia/layerling` di Docker Hub dan `ghcr.io/henmedia/layerling` untuk amd64 dan arm64), serta eksport statik untuk mana-mana pelayan web. Hidangkan eksport statik pada akar alamat (bukan dalam subfolder dan bukan dibuka terus dari cakera); dengan folder `store` boleh tulis dan PHP ia juga menyediakan storan projek bersama. Pada Docker atau Node, `LAYERLING_SHARED_PROJECTS_DIR` mengaktifkan storan pelayan bersama, dan salinan tempatan turut menyediakan jambatan MCP untuk alat AI.

Lagi: [Menjalankannya sendiri](chapter:offline-and-install#menjalankannya-sendiri)

### Salinan saya sendiri berhenti dengan "JavaScript heap out of memory". Apa perlu dibuat?

Pelayan kecil pada komputer anda kehabisan memori semasa menyediakan layerling. Ini berlaku pada komputer dengan kira-kira 8 GB memori; versi yang lebih baharu memerlukan jauh lebih sedikit. Tutup tetingkap "layerling server" dan mulakan layerling dengan pintasan "Start layerling": ia mengambil kemas kini dahulu. Jika anda memuat turun layerling sebagai fail ZIP, muat turun yang terkini. Sehingga salinan anda berjalan semula, anda boleh menggunakan layerling.com, yang tidak memerlukan pelayan pada komputer anda. Reka bentuk daripada salinan anda sendiri tidak muncul di sana, kerana pelayar menyimpannya secara berasingan bagi setiap alamat; ia tidak hilang.

Lagi: [Menjalankannya sendiri](chapter:offline-and-install#menjalankannya-sendiri)

### Pelayar dan tablet manakah yang berfungsi?

Chrome, Edge, Firefox dan Safari, pada komputer, tablet atau telefon; paparan 3D memerlukan WebGL. Beberapa perkara hanya boleh dilakukan oleh Chrome dan Edge: menulis ke dalam fail dan folder anda sendiri, folder sandaran dan membuka fail .lyl dengan klik dua kali. Pada tablet, jari melakukan perkara yang sama seperti butang kiri tetikus. Brave juga boleh menulis ke dalam fail anda sendiri dan folder sandaran sebaik sahaja anda membuka `brave://flags`, menetapkan **File System Access API** kepada Enabled dan melancarkan semula Brave; ia dimatikan di situ pada mulanya. Pada tablet, tekan lama membuka menu klik kanan bersama {{ui:contextMenu.selectMultiple}}, dua jari mengezum dan menggerakkan paparan, manakala {{ui:camera.touchRotate}} dan butang pemegang sentuh dalam bar paparan mengelakkan pergerakan tidak sengaja; Apple Pencil atau S Pen berfungsi lebih tepat daripada jari. Pada iPad atau iPhone, pasang layerling melalui Kongsi → “Tambah ke Skrin Utama” supaya peraturan tujuh hari Safari tidak memadamkan reka bentuk anda.

Lagi: [Jari dan stilus](chapter:tablet-and-touch#fingers-and-a-stylus)

### Mengapakah bar paparan saya berada dalam dua lajur?

Kerana paparan 3D tidak cukup tinggi untuknya dalam satu lajur; dalam dua lajur, tiada satu pun butangnya yang terkeluar di bawah tepi bawah. Kawalan yang lebih besar ({{ui:workspace.toolbarSize}}) memerlukan lebih banyak ketinggian: dalam satu lajur, bar tersebut memerlukan tetingkap pelayar setinggi kira-kira 1030 px dengan kawalan sederhana dan kira-kira 1430 px dengan kawalan besar. Dengan {{ui:workspace.measureBar}} dihidupkan, bar itu lebih pendek sebanyak tiga butang dan kekal dalam satu lajur daripada kira-kira 920 px dengan kawalan sederhana dan kira-kira 1270 px dengan kawalan besar.

Lagi: [Bar paparan](chapter:view-and-workplane#the-view-bar)

### Tetikus 3D saya tidak dikesan atau berpusing ke arah yang salah. Apa yang boleh saya lakukan?

Dalam Chrome atau Edge, buka tetapan dan di bawah {{ui:workspace.controls}} klik {{ui:workspace.spaceMouseConnect}}, kemudian pilih peranti tersebut; ini hanya perlu dilakukan sekali. Pelayar juga mengesan sesetengah tetikus 3D sebagai pengawal permainan: layerling akan mengambil tetikus tersebut sebaik sahaja anda menggerakkan tudungnya, tanpa klik itu. Arah yang terasa terbalik boleh anda tandakan di bawah butang tersebut; kedua-dua cara itu menyimpan tanda arahnya secara berasingan. Butang tambahan pada tetikus tidak digunakan. Dalam Firefox dan Safari, atau dengan 3DxWare, pemacu 3Dconnexion, tandakan {{ui:workspace.spaceMouse3dx}} sebagai gantinya: 3DxWare kemudian menggerakkan paparan dalam setiap pelayar, dan butang tetikus boleh menjalankan arahan layerling yang ditetapkan dalam tetapan 3DxWare. Paparan sentiasa kekal rata, jadi mencondongkan tudungnya ke kiri atau kanan tidak menggerakkannya.

Lagi: [Bergerak di sekitar paparan](chapter:view-and-workplane#moving-around)

### Reka bentuk saya tertutup dan halaman permulaan muncul semasa saya menggerakkan paparan. Mengapa?

Tetikus dengan roda yang boleh senget boleh menghantar “Kembali” kepada pelayar apabila anda menekan roda sedikit ke tepi. Semasa anda menekan butang tengah, layerling mengabaikan Kembali. Jika senget atau butang sisi masih mengeluarkan anda, buka tetapan dan di bawah {{ui:workspace.controls}} matikan {{ui:workspace.browserBackLeaves}}.

Lagi: [Bergerak di sekitar paparan](chapter:view-and-workplane#moving-around)

### Mengklik Top pada kiub paparan memutarkan keseluruhan reka bentuk saya. Mengapa?

Top sentiasa memutarkan paparan supaya bahagian hadapan plat berada di bahagian bawah. Jika anda melihat dari belakang atau sisi, reka bentuk akan berpusing untuk mencapai kedudukan itu. Untuk mengekalkan paparan berpusing seperti sedia ada, buka tetapan dan di bawah {{ui:workspace.appearance}} hidupkan {{ui:workspace.viewCubeKeepsTurn}}: Top dan Bottom, serta kekunci [[5]] dan [[6]], kemudian melihat terus ke bawah atau ke atas sambil mengekalkan putaran, dibundarkan kepada suku pusingan terdekat.

Lagi: [Penampilan: paparan](chapter:view-and-workplane#appearance-the-view)

### Mengklik sisi kiub paparan mengunci paparan. Bagaimanakah saya memutarnya secara bebas?

Dengan {{ui:workspace.viewCubeLocksSideView}} dihidupkan (secara lalai ia dimatikan), klik pada sisi kiub paparan atau kekunci [[1]] hingga [[6]] mengekalkan paparan rata pada sisi itu sehingga anda melepaskannya dengan [[Esc]], ikon kunci pada kiub atau sisi yang sama lagi. Untuk memutar paparan secara bebas serta-merta, buka tetapan dan di bawah {{ui:workspace.appearance}} matikan {{ui:workspace.viewCubeLocksSideView}}. Terpakai untuk semua reka bentuk dalam pelayar ini.

Lagi: [Penampilan: paparan](chapter:view-and-workplane#appearance-the-view)

### Mengapakah dua permukaan sejajar berkelip, atau bagaimanakah cara melihat dua permukaan sejajar?

Buka tetapan dan cari {{ui:workspace.flushFaces}} di bawah {{ui:workspace.appearance}}. Secara lalai ia ditetapkan kepada {{ui:workspace.flushFacesHatch}}, yang menghalang permukaan sejajar daripada berkelip dan menandakan permukaan rata bertindih bagi jasad dipilih berbanding semua jasad kelihatan lain dengan lorekan pepenjuru yang tenang (jaringan sangat halus melebihi 20,000 segi tiga dilangkau). Pilih {{ui:workspace.flushFacesCalm}} jika anda lebih suka paparan tenang tanpa sebarang tanda, atau {{ui:workspace.flushFacesFlicker}} untuk mengembalikan kelipan dahulu (berbeza mengikut kad grafik dan pelayar).

Lagi: [Penampilan: anak panah paksi dan garisan tepi](chapter:view-and-workplane#appearance-axis-arrows-and-edge-lines)

### Ukuran atau pemegang menutup bahagian kecil saya. Bagaimana menyembunyikannya?

[[Q]] menyembunyikan ukuran dan [[Shift+Q]] pemegang di sekeliling pilihan; kekunci yang sama memaparkannya semula. Kekunci anak panah dan seretan masih berfungsi, dan menahan [[V]] menunjukkan semuanya seketika. Untuk menyembunyikan lebih banyak, seperti grid atau garis panduan, gunakan {{ui:detail.title}} pada bar paparan.

Lagi: [Tahap perincian](chapter:view-and-workplane#tahap-perincian)

### Bagaimana saya menggerakkan bentuk lurus ke atas atau ke bawah dengan kekunci anak panah?

Pilih bentuk dan tekan [[Ctrl]]+[[↑]] atau [[Ctrl]]+[[↓]] ([[Cmd]] pada Mac) untuk menaikkannya atau menurunkannya, tidak kira pandangan. Pada plat asas ia bergerak lurus ke atas dan ke bawah; pada satah kerja yang anda letakkan, ia bergerak bersudut tepat dengan satah kerja itu. Kekunci anak panah tanpa [[Ctrl]] menggerakkan bentuk di atas satah kerja dan mengikut pandangan: [[↑]] sentiasa bergerak menjauhi anda. Dilihat dari atas (kiub paparan di kiri atas, “Top”), ia sepadan tepat dengan arah skrin.

Lagi: [Menggerakkan dengan papan kekunci](chapter:shapes#menggerakkan-dengan-papan-kekunci)

### Bolehkah saya memindahkan panel alat atau menu ke monitor kedua?

Tidak. Oleh sebab layerling berjalan di dalam pelayar dan bukannya sebagai aplikasi desktop asli, pelayar tidak membenarkan panel diseret keluar dari tetingkap pelayar ke skrin lain, serta mengehadkan tetingkap timbul dan tetingkap berasingan kerana sering disalahgunakan — dan setiap pelayar mengendalikannya secara berbeza. Memisahkan menu interaktif ke tetingkap pelayar lain juga akan mengganggu seretan bentuk ke satah kerja, mengalihkan fokus papan kekunci daripada pintasan dan menimbulkan pepijat khusus pelayar. Untuk dua monitor, gunakan {{ui:camera.secondView}} pada bar paparan untuk membuka paparan 3D kedua reka bentuk anda dalam tetingkapnya sendiri; di dalam tetingkap utama, panel alat boleh digerakkan secara bebas atau dilipat untuk memberi ruang kepada satah kerja.

Lagi: [Paparan kedua dalam tetingkapnya sendiri](chapter:view-and-workplane#paparan-kedua-dalam-tetingkapnya-sendiri)

## AI

### Apakah cara paling mudah untuk menyediakan AI?

Berikan AI yang boleh bekerja pada komputer anda alamat `https://github.com/henmedia/layerling` dan minta ia menyediakan layerling bersama pelayan MCP untuk anda. Ia memerlukan program seperti tab Code dalam aplikasi Claude, Claude Code, Codex, Antigravity atau Grok Build. Untuk Windows dan Mac, panduan ini juga menyertakan langkah demi langkah.

Lagi: [Langkah demi langkah untuk pemula](chapter:ai-with-mcp#step-by-step-for-beginners)

### Mengapakah AI tidak dapat mencapai layerling.com?

Jambatan antara AI dan editor hanya wujud dalam salinan layerling yang dijalankan pada komputer anda sendiri. Pada layerling.com ia sentiasa dimatikan, dan sembang dalam pelayar tidak boleh memasang apa-apa. Jadi AI memerlukan layerling dimulakan secara setempat dan program yang menyokong MCP.

Lagi: [Menyediakan AI](chapter:ai-with-mcp#setting-up)

### Adakah aplikasi yang dipasang itu salinan setempat?

Tidak jika anda memasangnya daripada layerling.com: ia masih merupakan layerling.com dalam tetingkapnya sendiri, walaupun ia juga boleh dimulakan tanpa internet. Salinan setempat mempunyai pelayan kecil yang berjalan pada komputer anda, dan AI berkomunikasi dengan editor melaluinya menggunakan MCP; aplikasi web tidak mempunyai pelayan sedemikian. Selepas permulaan pantas, salinan anda sendiri berjalan di `http://127.0.0.1:3000/`.

Lagi: [Menyediakan AI](chapter:ai-with-mcp#setting-up)

### AI manakah yang berfungsi, dan berapakah kosnya?

Mana-mana program yang menyokong MCP; panduan ini menerangkan Claude, Codex, Antigravity dan Grok Build. Sembang pada laman web atau dalam aplikasi telefon tidak dapat mencapai layerling, kerana ia tidak dapat memulakan apa-apa pada komputer anda. layerling sendiri tidak mengenakan sebarang bayaran. Kos AI bergantung kepada penyedianya: sebagai contoh, tab Code dalam aplikasi Claude adalah sebahagian daripada pelan berbayar Claude.

Lagi: [Menyediakan AI](chapter:ai-with-mcp#setting-up)

### Gemini CLI tidak lagi berfungsi – apa sekarang?

Sejak Jun 2026 Google tidak lagi membenarkan akaun peribadi menggunakan Gemini CLI. Gunakan Google Antigravity sebagai ganti, sama ada aplikasi atau alat baris perintahnya `agy`: ia menemui kemahiran layerling dalam folder projek dengan sendiri, dan pelayan MCP dimasukkan ke dalam konfigurasi globalnya.

Lagi: [Antigravity](chapter:ai-with-mcp#antigravity)

### Bagaimanakah salinan saya sendiri mendapat kemas kini?

Jika anda memulakannya dengan pintasan "Start layerling", ia mengambil versi terbaharu setiap kali dimulakan, termasuk pelayan MCP. Jika ia dimulakan dengan cara lain, contohnya oleh AI dengan `npm run dev`, ia kekal seperti sedia ada: mulakannya dengan pintasan itu selepas ini, atau minta AI mengemas kini layerling (`git pull` dan `npm install`) dan memulakannya semula. Mulakan semula klien AI selepas itu supaya ia melihat alat baharu. Semasa layerling masih berjalan, pintasan itu hanya membukanya semula: tutup tetingkap "layerling server" terlebih dahulu. Tetingkap yang dibuka oleh pintasan itu menyatakan sama ada ia telah dikemas kini, atau mengapa ia melangkau kemas kini, contohnya kerana fail dalam folder telah diubah. Untuk mengekalkan versi sedia ada dan melangkau kemas kini, cipta fail kosong bernama no-update.txt dalam folder layerling; padamkannya untuk mendapat kemas kini semula. Anda tidak memerlukan fail zip daripada nota keluaran.

Lagi: [Menyediakan AI](chapter:ai-with-mcp#setting-up)

### Data manakah yang dihantar kepada penyedia AI?

Apa yang dibaca oleh AI: objek dalam reka bentuk yang terbuka dan gambar paparan yang diambilnya. Ia dihantar kepada penyedia program AI anda sama seperti perkara lain yang anda taip di sana. Jambatan itu sendiri berjalan pada komputer anda, dan tanpa AI tiada apa yang keluar daripadanya.

Lagi: [Apa yang AI boleh lakukan](chapter:ai-with-mcp#what-the-ai-can-do)

## Memori, kelajuan dan sejarah

### Mengapakah layerling menjadi perlahan dengan fail STL saya?

STL ialah mesh segi tiga, dan yang terlalu besar menjadikan editor lebih perlahan, mengambil banyak memori dan melambatkan penyimpanan. layerling memaklumkan hal ini selepas import bermula daripada 400,000 segi tiga dalam satu mesh, atau satu juta dalam keseluruhan reka bentuk. Permudahkan mesh dahulu, import bahagian yang anda perlukan sahaja, atau bina bahagian itu daripada bentuk layerling sendiri.

Lagi: [Mesh besar](chapter:files-and-saving#large-meshes)

### Mengapakah tekstur permukaan mengambil masa lama atau memperlahankan reka bentuk saya?

{{ui:inspector.surfaceTexture}} membahagikan jasad kepada jejaring segi tiga halus (sehingga 600,000 segi tiga), dan setiap langkah buat asal menyimpan salinan jejaring itu dalam memori. Sapukan tekstur hanya pada permukaan yang kelihatan dengan {{ui:inspector.surfaceFacesPick}} (permukaan lain kekal sedikit segi tiga), gunakan {{ui:inspector.surfaceSpacing}} lebih kasar atau {{ui:inspector.surfaceDetail}} lebih rendah, dan sapukan tekstur paling akhir selepas memotong dan membulatkan. Untuk paparan 3D yang lancar, hidupkan {{ui:workspace.fastMode}} dalam tetapan.

Lagi: [Tekstur permukaan](chapter:shapes#tekstur-permukaan)

### Mengapakah terdapat langkah yang hilang daripada sejarah saya?

Dua perkara memendekkannya. Tetapan {{ui:workspace.savedHistory}} menyimpan 100 langkah bagi setiap reka bentuk melainkan anda menukarnya, dan langkah yang lebih lama akan digugurkan. Selain itu, apabila reka bentuk terlalu besar untuk disimpan bersama keseluruhan sejarahnya, layerling menyimpannya dengan separuh daripada langkah tersebut, kemudian separuh lagi, dan memaklumkan kepada anda. Reka bentuk itu sendiri sentiasa disimpan sepenuhnya.

Lagi: [Sejarah tersimpan](chapter:view-and-workplane#saved-history)

### Apa yang perlu saya lakukan apabila storan pelayar penuh?

Jangan tutup atau muat semula tab: perubahan terbaharu anda hanya berada di situ. Simpan salinan dahulu dengan eksport sebagai .lyl. Notis merah dalam editor mempunyai butang {{ui:notice.designNotSavedSaveCopy}} untuk ini: ia memuat turun reka bentuk seperti sekarang, tanpa sejarahnya, dan ia berfungsi walaupun storan penuh. Kemudian buat ruang: padamkan langkah dalam paparan sejarah, buang reka bentuk yang tidak lagi diperlukan, atau buat sandaran dan padamkannya.

Lagi: [Reka bentuk anda, sandaran anda](chapter:files-and-saving#your-designs-your-backup)

### Reka bentuk tidak disimpan, walaupun storan hampir kosong. Apa sekarang?

Selalunya pelayar ditetapkan untuk memadam data tapak semasa ditutup: ia kemudian hanya memberi layerling.com kira-kira 300 MB walaupun ia melaporkan jauh lebih banyak ruang kosong, menolak penyimpanan apabila penuh, dan mungkin juga memadam reka bentuk anda apabila semua tetingkap ditutup. Simpan reka bentuk anda dahulu: yang ini dengan eksport sebagai .lyl, dan yang lain dengan {{ui:dashboard.backupAll}} pada halaman mula. Kemudian benarkan tapak menyimpan data pada peranti anda (dalam Chrome di bawah `chrome://settings/content/siteData`; itu turut merangkumi aplikasi yang dipasang). Hanya jika bukan itu puncanya, padamkan data tapak layerling.com dalam tetapan pelayar (dalam Chrome di bawah `chrome://settings/content/all`), buka layerling semula dan kembalikan semua dengan {{ui:dashboard.restoreBackup}}. Jika mesej itu muncul semula, semak baki ruang kosong pada cakera. Nota merah boleh dilipat menjadi jalur kecil dengan anak panah di bahagian atas kanan, dan dialihkan melalui bar tajuknya.

Lagi: [Reka bentuk anda, sandaran anda](chapter:files-and-saving#your-designs-your-backup)

### Berapa besarkah sesuatu reka bentuk boleh jadi?

Tiada satu angka tunggal; ia bergantung kepada tempat reka bentuk disimpan. Dalam pelayar, pelayar yang menetapkan hadnya, bukan layerling: Chrome dan Edge membenarkan sesuatu laman menggunakan sehingga 60 % daripada cakera, biasanya berbilang gigabait untuk semua reka bentuk anda bersama. Satu reka bentuk, sebagai .lyl atau disimpan sekaligus, boleh bersaiz sehingga 512 MB dalam keadaan mampat dan 1 GB dalam keadaan tidak mampat, dan satu mesh yang diimport sehingga kira-kira 3.3 juta segi tiga. Dengan storan pelayan pada pelayan anda sendiri, hadnya ialah 512 MB bagi setiap reka bentuk. Perkara yang menjadikan reka bentuk besar kebanyakannya ialah sejarahnya, kerana setiap langkah menyimpan meshnya. Bar kecil di bahagian bawah tengah tetingkap menunjukkan sejauh mana reka bentuk anda menghampirinya: ia terisi daripada hijau melalui kuning dan jingga hingga merah, menunjuk kepadanya memaparkan saiz sejarah dan sepenuh mana storan pelayar, dan klik membuka langkah sejarah bersama saiznya.

Lagi: [Membuat sandaran dan memindahkan fail](chapter:files-and-saving#backing-up-and-passing-on)

### Reka bentuk saya terlalu besar untuk disimpan. Apa sekarang?

Sejarah dan meshnya bersama-sama mengambil terlalu banyak ruang. Hadnya ialah 64 MB untuk data projek sebagai teks biasa, sebelum ia dimampatkan; ia bukan saiz fail pada cakera, yang boleh mencecah sehingga 512 MB dalam keadaan mampat. Teks tersebut perlu dibaca ke dalam tab pelayar sekaligus dan ditukarkan kepada objek, yang menggunakan berganda-ganda memorinya daripada saiz asalnya, sedangkan satu tab hanya mendapat beberapa GB walau berapa banyak pun RAM yang ada pada komputer. layerling telah pun mencuba dengan bilangan langkah sejarah yang lebih sedikit sebelum memaklumkan hal ini. Padamkan sejarah dalam paparan sejarah, permudahkan mesh yang paling berat diimport, atau simpan fail .lyl dengan keadaan semasa sahaja. Nota merah tentangnya dalam editor mempunyai butang {{ui:historyView.delete}}, jadi anda tidak perlu membuka paparan sejarah untuk itu. Jika mesej menyatakan bahawa satu objek terlalu besar, satu mesh tunggal atau fail yang diimport melebihi kapasiti yang boleh ditampung oleh fail projek: dalam hal ini sejarah bukan puncanya, dan hanya mempermudahkan mesh tersebut atau mengeluarkan objek itu yang dapat membantu.

Lagi: [Membuat sandaran dan memindahkan fail](chapter:files-and-saving#backing-up-and-passing-on) dan [Mempermudah mesh yang diimport](chapter:files-and-saving#simplifying-an-imported-mesh)

### Pelayar kehabisan memori. Apa yang membantu?

Ini berlaku dengan mesh yang mempunyai jutaan segi tiga, apabila satu langkah memerlukan lebih banyak memori daripada yang diperuntukkan kepada satu tab pelayar. Kurangkan bilangan segi tiga bagi mesh yang diimport dengan {{ui:editor.tool.simplify}}, tutup tab lain dan cuba lagi. Sejarah yang lebih pendek turut membantu apabila ia berlaku semasa menyimpan. Nota merah dalam editor menawarkan {{ui:historyView.delete}} untuk tujuan itu.

Lagi: [Mesh besar](chapter:files-and-saving#large-meshes)

### Reka bentuk dibuka dengan sangat perlahan atau tidak dapat dibuka langsung. Apa yang boleh saya lakukan?

Kebiasaannya sejarah langkah buat asalnya telah menjadi sangat besar. {{ui:dashboard.openWithoutHistory}} dalam menu reka bentuk pada halaman mula hanya membaca keadaan semasa; ia memadamkan langkah-langkah terdahulu selama-lamanya, jadi buat sandaran reka bentuk itu dahulu jika anda mahu menyimpannya. Versi terdahulu daripada sandaran dibuka sebagai reka bentuk baharu.

Lagi: [Membuat sandaran dan memindahkan fail](chapter:files-and-saving#backing-up-and-passing-on)

### layerling tersangkut-sangkut. Tetapan manakah yang membantu?

{{ui:workspace.fastMode}} dalam tetapan mematikan bayang-bayang, garis tepi pada semua jasad dan inersia kamera, serta melukis paparan pada resolusi skrin sahaja. Semak sama ada pelayar menggunakan kad grafik: `chrome://gpu` atau `edge://gpu` sepatutnya memaparkan "Hardware accelerated" di sebelah WebGL. Mesh yang diimport bersaiz besar ialah punca lazim yang satu lagi.

Lagi: [Apabila layerling terasa perlahan](chapter:view-and-workplane#when-layerling-feels-slow)

### Editor terhenti atau mengira untuk masa yang lama. Tunggu atau muat semula?

Tunggu dahulu. Potongan, kumpulan dan kerja tepi dikira di latar belakang, dan {{ui:status.computing}} dipaparkan semasa ia berjalan; tugas yang panjang seperti pengosongan akan berhenti sendiri dengan satu mesej dan tidak mengubah apa-apa. Jika kernel CAD terpaksa dimulakan semula, mesej itu akan memaklumkannya dan tiada muat semula diperlukan. Memuat semula adalah selamat, kerana setiap perubahan disimpan sendiri, dengan satu pengecualian: semasa notis merah {{ui:notice.designNotSavedTitle}} dipaparkan, eksport fail .lyl terlebih dahulu.

Lagi: [Apabila layerling terasa perlahan](chapter:view-and-workplane#when-layerling-feels-slow)

### layerling menyatakan sebahagian daripadanya tidak dapat dimuatkan. Apa sekarang?

Satu fail program tidak sampai, atau salinannya pada komputer anda rosak. Reka bentuk yang anda simpan tidak terjejas. Dengan sambungan internet, kembali ke halaman mula dan buka reka bentuk itu sekali lagi: layerling akan mengambil sendiri fail yang rosak daripada pelayan. Jika mesej itu masih ada, tutup layerling sepenuhnya dan mulakan semula beberapa minit kemudian. Jangan kosongkan data pelayar untuk ini: reka bentuk anda akan turut dipadamkan.

Lagi: [Kemas kini](chapter:offline-and-install#updates)

### Paparan 3D kekal kosong, atau mesej menyatakan ia tidak dapat dimulakan. Apa sekarang?

Pelayar tidak dapat memulakan WebGL, yang melukis paparan 3D. Puncanya terletak pada pelayar atau pemacu grafik, bukan pada reka bentuk anda, dan reka bentuk yang anda simpan tidak dipadamkan. Tutup tab lain dengan kandungan 3D dan mulakan semula pelayar, hidupkan pecutan perkakasan, benarkan WebGL jika tetapan privasi atau sambungan menyekatnya, serta kemas kini pelayar dan pemacu grafik. Pelayar lain ialah ujian yang pantas.

Lagi: [Apabila layerling terasa perlahan](chapter:view-and-workplane#when-layerling-feels-slow)

## Model yang diimport

### Beralih daripada program CAD lain: jenis fail apakah yang boleh diimport dan apakah yang dibawa bersama?

Import STEP apabila program CAD anda mengeksportnya: STEP membawa geometri CAD tepat (bulatan tepi, serongan dan permukaan melengkung berfungsi terus), nama bahagian, warna dan pemasangan sebagai berkas bersarang. STL, OBJ dan 3MF masuk sebagai jejaring segi tiga (3MF dan OBJ dengan `.mtl` atau ZIP mengekalkan warna, dan permukaan 3MF yang dicat dalam penghiris kekal dicat); jalankan {{ui:editor.tool.makeExact}} pada jejaring teknikal untuk membina semula permukaan tepat. Untuk garis luar 2D, DXF mengimport bentuk tertutup setinggi 4 mm dengan lubang berasingan dan lengkok sebenar, SVG menjadi jasad lakaran 4 mm boleh disunting, dan gambar PNG/JPG disurih menjadi lakaran.

Lagi: [Mengimport](chapter:files-and-saving#mengimport)

### "Ringkaskan jejaring" atau "Jadikan tepat": yang mana satu?

{{ui:editor.tool.simplify}} mengekalkan sebahagian daripada segi tiga, supaya model yang berat menjadi lebih ringan; ia kekal sebagai mesh. {{ui:editor.tool.makeExact}} membina semula model yang terdiri daripada satah, silinder, kon dan sfera sebagai badan CAD sebenar, supaya fillet dan chamfer mengikut tepi yang kemas dan eksport STEP membawa muka yang sebenar. Ia menyokong sehingga 400,000 segi tiga; figura atau imbasan kekal sebagai mesh. Bagi bahagian teknikal yang besar: ringkaskan dahulu dengan {{ui:simplify.keepEdges}} dihidupkan, kemudian jadikannya tepat.

Lagi: [Meringkaskan mesh yang diimport](chapter:files-and-saving#simplifying-an-imported-mesh) dan [Menjadikan mesh yang diimport tepat](chapter:files-and-saving#making-an-imported-mesh-exact)

### Mesh saya mempunyai terlalu banyak segi tiga untuk dipotong. Adakah had itu tetap?

Tidak. 250,000 segi tiga hanyalah tetapan lalai untuk memotong mesh yang diimport, supaya komputer yang lebih perlahan tidak terhenti. Simpan reka bentuk anda, kemudian klik butang dalam mesej yang menaikkan had; selepas pengumpulan, ia terus mengumpulkan semula. Anda juga boleh menetapkan {{ui:workspace.booleanTriangleLimit}} sendiri, dalam tetapan di bawah {{ui:workspace.appearance}}, sehingga 5 juta. Pada komputer yang pantas, lubang dalam mesh 600,000 segi tiga mengambil beberapa saat; dengan 2 juta, ia boleh mengambil 20 saat atau lebih dan beberapa GB memori. Jika itu terlalu berat untuk komputer anda, kurangkan mesh dahulu dengan {{ui:editor.tool.simplify}}.

Selalunya anda tidak perlu membuat kumpulan langsung: lubang yang dibiarkan tidak dikumpulkan akan ditolak daripada setiap jasad secara berasingan apabila anda mengeksport. Cara ini lebih pantas, dan model berbilang warna seperti litofan mengekalkan lapisan warnanya, yang akan digabungkan menjadi satu jasad jika dikumpulkan. Jika eksport masih mengambil masa lama dan jasad-jasad itu hanya bersentuhan, tandakan {{ui:export.keepOverlaps}} dalam tetingkap eksport.

Lagi: [Meringkaskan mesh yang diimport](chapter:files-and-saving#simplifying-an-imported-mesh)

### Mengapa pemotongan gagal, atau mengapa mesh saya "tidak kedap air"?

Sesuatu badan hanya boleh dipotong apabila permukaannya tertutup. Jika mesh yang diimport mempunyai celah, layerling menamakan bahagian itu dan bilangan tepi terbuka lalu mengabaikannya. Lubang kecil akan ditutup sendiri; lubang yang lebih besar perlu dibaiki dalam program asal model tersebut atau dalam alat pembaikan mesh. Pemeriksaan cetakan menunjukkan badan mana yang terbuka.

Lagi: [Memeriksa cetakan](chapter:printing#checking-the-print)

### Bagaimanakah cara mengimport SVG dengan betul?

SVG masuk sebagai badan lakaran setinggi 4 mm, dan titik-titiknya boleh diubah dalam mod lakaran. Taipkan lebar dalam milimeter ke dalam tetingkap import sebelum mengimport; tanpa nombor, ia mengekalkan saiznya sendiri. Garis luar yang bersilang dengan dirinya sendiri masuk dengan ruang kosong di tempat ia bertindih dengan dirinya sendiri, seperti bahagian tengah bintang berbucu lima yang dilukis dengan satu garisan; bentuk yang tidak dapat dibina menjadi pepejal dikecualikan dan dikira. Dalam kes itu, cantumkan bahagian-bahagiannya dan tutup garis luar dalam program lukisan, kemudian import semula. Garis luar yang tidak dapat dibina menjadi badan tepat akan memasukkan SVG sebagai mesh, dan editor akan memaklumkannya: mesh tidak mempunyai tetapan isi dan tiada {{ui:nameTag.makeLayers}}. Tukar teks kepada laluan dalam program lukisan dahulu: huruf yang kekal sebagai teks tidak dibaca.

Lagi: [Mengimport](chapter:files-and-saving#importing)

### Bagaimanakah cara mendapatkan garis luar atau siluet SVG yang mempunyai beberapa warna?

SVG yang mempunyai beberapa warna masuk sebagai satu badan bagi setiap warna, jadi isinya tidak boleh ditetapkan untuk kesemuanya sekaligus. Pilih semua bahagiannya dan klik {{ui:camera.sketchFromOutline}} pada bar paparan: garis luar gabungannya yang dilihat dari atas menjadi satu lakaran baharu, dan {{ui:sketch.finishSketch}} menjadikannya satu badan. Dalam sifatnya, {{ui:prop.sketchSilhouette}} meninggalkan lubang-lubangnya, dan {{ui:prop.sketchFill}} {{ui:prop.sketchFill.outside}} menukarkannya menjadi garis luar sahaja. Bahagian warna asal kekal seperti sedia ada.

Lagi: [Isi dan siluet](chapter:sketches#fill-and-silhouette)

### Bagaimanakah cara menjadikan model import yang berongga sebagai pepejal?

Model yang dieksport dengan dinding dan bahagian dalam yang kosong terdiri daripada dua permukaan: cangkerang luar dan cangkerang dalam. Kedua-dua permukaan itu membentuk satu badan yang sama, jadi {{ui:inspector.separateParts}} tidak memisahkannya. Letakkan satu bentuk ringkas, seperti kotak atau sfera, di dalam model supaya ia meliputi seluruh ruang dalam yang kosong tanpa terkeluar dari dinding, pilih kedua-duanya dan klik {{ui:editor.tool.group}}: model itu kemudian menjadi pepejal.

Lagi: [Pengumpulan](chapter:solids-and-holes#grouping)

### Bolehkah saya melicinkan jejaring atau menggerakkan titik satu demi satu?

Tidak. layerling dibuat untuk jasad tepat, jadi tiada alat untuk melicinkan atau mengukir permukaan, atau menyeret titik satu demi satu. Licinkan imbasan atau patung dalam MeshLab atau Blender sebelum mengimportnya. Satu bahagian pada komponen masih boleh dibaiki di sini: {{ui:editor.tool.deleteFace}} membuang bonjol atau lengkungan daripada jasad yang mempunyai muka tepat, {{ui:faceTool.title}} menolak muka rata ke luar atau ke dalam, dan {{ui:editor.tool.hull}} pada dua kotak kecil, satu di setiap sisi anak tangga, mengisi anak tangga itu. Bahagian yang terkeluar dipotong dengan bentuk yang ditetapkan kepada {{ui:inspector.hole}}.

Lagi: [Memadam muka](chapter:edges-and-hollowing#deleting-faces) dan [Menolak muka keluar atau ke dalam](chapter:select-and-arrange#pushing-a-face-out-or-in)

## Fillet dan chamfer

### Bagaimanakah cara membulatkan bucu kotak atau plat?

Untuk bahagian baharu, ambil {{ui:shape.roundedBox}} daripada {{ui:library.section.basic}}, atau {{ui:shape.box}}, yang bertukar menjadi satu sebaik sahaja anda membulatkannya. {{ui:prop.cornerFillet}} dalam sifat, atau titik pada model, menetapkan jejari keempat-empat bucu menegak, dan bucu itu kekal bulat apabila anda menukar saiz. {{ui:prop.topBottomFillet}} membulatkan tepi atas dan bawah juga; biarkan pada 0 untuk plat rata. Pada badan yang sedia ada, pilihnya, klik {{ui:editor.tool.fillet}}, kemudian {{ui:edge.verticalEdges}}, tetapkan saiz dan klik {{ui:edge.apply}}.

Lagi: [Membuat chamfer dan fillet pada tepi](chapter:edges-and-hollowing#chamfering-and-filleting-edges)

### Mengapa fillet tidak dapat digunakan?

Kebiasaannya ia terlalu besar untuk tempat tersebut: ia akan melanggar muka bersebelahan, atau tepi itu membengkok lebih ketat daripada jejarinya. Kurangkan satu atau dua milimeter selalunya memadai, dan pada sudut tajam fillet memerlukan lebih banyak ruang daripada yang ditunjukkan oleh jejarinya. Jika tepi-tepi tidak dapat dibulatkan bersama-sama, ambil lebih sedikit pada satu masa; tepi yang menghalang dilukis dengan warna merah. {{ui:edge.findLargest}} mencari saiz tersebut untuk anda.

Untuk tepi luar ada juga cara lain: bina bentuk ringkas dengan garis luar dan saiz yang sama, seperti kotak atau kapsul, buat chamfer atau fillet padanya, letakkannya tepat di atas bahagian anda, pilih kedua-duanya dan klik {{ui:editor.tool.intersect}}. Hanya bahagian yang dikongsi kedua-duanya kekal, jadi bahagian anda mendapat tepi yang sama. Cara ini hanya boleh membuang bahan.

Lagi: [Membuat chamfer dan fillet pada tepi](chapter:edges-and-hollowing#chamfering-and-filleting-edges)

### Mengapa fillet saya hilang selepas saya mengubah lakaran?

Jika anda mengubah lakaran dengan {{ui:inspector.editSketch}}, badan dibina semula dan mempunyai tepi baharu. layerling meletakkan semula fillet dan chamfer pada tepi yang berada di kedudukan tepi lama, selagi badan itu mempunyai bilangan tepi yang sama seperti sebelumnya. Jika bucu bertambah atau berkurang, ciri itu ditinggalkan dan mesej menyatakan bilangannya. Buat asal mengembalikan semuanya.

Lagi: [Membina badan daripadanya](chapter:sketches#making-a-body-from-it)

### Mengapa saya tidak dapat memilih sesetengah tepi model yang diimport?

STL, OBJ dan 3MF hanya membawa segi tiga, dan alat tepi berfungsi pada mesh sehingga 4,000 segi tiga. {{ui:editor.tool.makeExact}} menukarkan bahagian teknikal menjadi badan CAD sebenar, yang mana lubang bulat mempunyai satu rim bulat yang boleh diikuti oleh fillet. Fail STEP membawa geometri tepat dari awal lagi.

Lagi: [Menjadikan mesh yang diimport tepat](chapter:files-and-saving#making-an-imported-mesh-exact)

### Bagaimana saya membuat chamfer atau membulatkan bukaan pada jasad dengan tekstur permukaan atau mesh padat?

{{ui:inspector.surfaceTexture}} menukar bentuk menjadi mesh segi tiga padat melebihi had 4,000 segi tiga bagi {{ui:editor.tool.chamfer}} dan {{ui:editor.tool.fillet}}, manakala {{ui:editor.tool.simplify}} sehingga 4,000 segi tiga akan merosakkan alur atau corak halus. Sebaliknya, letakkan tekstur pada langkah terakhir: nyahkumpul, klik {{ui:inspector.surfaceRemove}} ([[Alt+X]]) untuk mendapatkan semula bentuk tepat yang licin, kumpulkannya dengan lubang, jalankan {{ui:editor.tool.chamfer}} atau {{ui:editor.tool.fillet}} pada bibir bukaan, kemudian gunakan {{ui:inspector.surfaceTexture}} semula pada penghujung (biarkan {{ui:inspector.surfaceInside}} dimatikan atau gunakan {{ui:inspector.surfaceFacesPick}} supaya hanya dinding luar mendapat corak). Pada mesh STL yang diimport, letakkan {{ui:shape.cylinder}} sebagai lubang selari dengan permukaan atas bukaan pada ketinggian chamfer, hidupkan {{ui:inspector.keepProportions}} di bawah {{ui:inspector.taper}}, jadikan {{ui:prop.topWidth}} lebih lebar daripada {{ui:prop.bottomWidth}} sebanyak dua kali saiz chamfer, dan kumpulkan untuk memotong serongan 45° terus ke dalam mesh.

Lagi: [Tekstur permukaan](chapter:shapes#tekstur-permukaan) dan [Membuat chamfer dan fillet pada tepi](chapter:edges-and-hollowing#chamfering-and-filleting-edges)

## Kumpulan, lubang dan saiz

### Mengapa lubang menjadi bujur apabila saya meregangkan kumpulan?

Kumpulan yang diubah saiz meregangkan segala-galanya di dalamnya, seolah-olah dilukis di atas getah. Pilih {{ui:inspector.groupResizeKeepParts}} di bawah {{ui:inspector.groupResize}} dalam tetapan kumpulan: bahagian yang merentangi kumpulan akan meregang, manakala lubang dan bahagian kecil mengekalkan saiznya serta jaraknya ke sisi yang lebih hampir.

Lagi: [Mengubah saiz kumpulan: mengekalkan lubang dan bahagian kecil](chapter:solids-and-holes#resizing-a-group-keeping-holes-and-small-parts)

### Mengapa sambungan dovetail saya menjadi lebih besar apabila saya menjadikannya lubang?

Supaya separuh yang satu lagi dapat meluncur masuk: sebagai lubang, {{ui:shape.dovetail}} membesar pada setiap sisi mengikut {{ui:prop.dovetailClearance}}, 0.2 mm pada mulanya. Lebar dan panjang yang dipaparkan kekal seperti bentuk pejal. {{ui:shape.profileBar}} juga begitu. Jika anda hanya mahukan trapezoid, tetapkan {{ui:prop.dovetailClearance}} kepada 0, dan lubang itu sama besar dengan bentuk pejal. Jika bahagian itu berada dalam kumpulan, buka kumpulan dengan {{ui:group.edit}} dan pilih bahagian itu untuk mengubahnya.

Lagi: [Ekor merpati](chapter:threads-and-mechanics#ekor-merpati)

### Bagaimana saya memusingkan sambungan ekor merpati semasa membelah bahagian?

Dalam tetapan ekor merpati, bukan dengan satah: dengan {{ui:split.connectors.dovetail}} dipilih, matikan {{ui:split.dovetailAutoTurn}} dan tetapkan {{ui:split.dovetailTurn}}. 0 meletakkan lidah memanjang, 90 melintang, dan sudut di antaranya memusingkannya sebanyak itu. {{ui:split.connectorCount}} menentukan berapa banyak lidah bersebelahan. Memusingkan seluruh reka bentuk tidak membantu, kerana arah automatik mengikut muka potongan.

Lagi: [Pembelahan](chapter:solids-and-holes#pembelahan)

### Mengapa benang saya kekal sama saiz apabila saya membesarkan kumpulan?

Benang pada plat atau tanpa dinding bulat di sekelilingnya mengekalkan saiznya supaya skru masih muat. Benang pada dinding badan bulat, seperti balang atau penutup, membesar diameternya bersama badan itu apabila anda membesarkan kumpulan secara sama rata pada kedua-dua arah melintang paksinya. Picnya kekal sama. Ubah saiz kedua-dua bahagian (balang dan penutup) dengan cara yang sama supaya ia masih muat bersama. Untuk menetapkan diameter sendiri, buka kumpulan atau nyahkumpulkannya, pilih benang dan taip diameternya. Lubang berulir yang dipotong terus pada gelang bulat yang nipis, tanpa lubang gerek sendiri, turut membesar bersama gelang itu.

Lagi: [Mengubah saiz kumpulan: mengekalkan lubang dan bahagian kecil](chapter:solids-and-holes#resizing-a-group-keeping-holes-and-small-parts)

### Mengapa lubang berulir saya lebih kecil daripada saiz yang saya taip?

Lebar yang ditunjukkan pada lubang berulir dalam paparan termasuk serongan di mulutnya, yang lebih lebar daripada ulir itu sendiri. Jika anda menaip 97.5 mm di situ, ulir dengan pic 2 mm menjadi kira-kira 95.3 mm, dan picnya juga berubah sedikit. Sebaliknya, taip saiz itu dalam {{ui:prop.diameter}} pada panel sifat, untuk lubang dan untuk bolt yang sepadan, dan berikan nilai {{ui:prop.pitch}} yang sama kepada kedua-duanya. Nilai {{ui:prop.clearance}} kemudian ditambah pada lubang dan menjadikannya lebih lebar, tidak sekali-kali lebih sempit. Jika diukur antara hujung-hujung ulir, setiap lubang berulir lebih sempit daripada diameternya. Jika lubang lebih sempit di satu hujung berbanding hujung yang lain, ulirnya tirus, selalunya kekal daripada saiz paip NPT yang ukurannya diubah kemudian. Klik {{ui:inspector.threadMakeStraight}} dalam sifat, untuk lubang dan untuk bolt. {{ui:prop.clearance}} hanya dikira bagi {{ui:thread.bore}}: {{ui:thread.rod}} yang dijadikan lubang tiada kelonggaran. Baris di bawah {{ui:prop.diameter}} menunjukkan kedua-dua lebar, dan {{ui:thread.counterpart}} menambah bahagian yang sepadan, termasuk kelegaan.

Lagi: [Ulir untuk percetakan 3D](chapter:threads-and-mechanics#threads-for-3d-printing)

### Mengapa silinder saya kekal bulat apabila saya menarik satu sisi?

Silinder mempunyai satu diameter, jadi setiap pemegang mengubah kedua-dua sisi bersama-sama, sama ada {{ui:inspector.keepProportions}} dihidupkan atau dimatikan. Untuk bentuk bujur, pilih silinder dan klik {{ui:inspector.makeEllipse}} dalam sifatnya: ia menjadi {{ui:shape.ellipse}}, badan yang sama, yang panjang dan lebarnya kemudian boleh anda tetapkan satu demi satu. Silinder yang mempunyai chamfer, fillet atau dinding, yang dibalut, dihiris atau dikumpulkan, atau yang telah ditukar menjadi jejaring, tidak boleh diubah dengan cara ini; gunakan {{ui:shape.ellipse}} dari awal untuk keadaan tersebut.

Lagi: [Tetapan bentuk](chapter:shapes#the-shape-s-settings)

### Saiz bahagian saya berubah apabila saya memutar roda tetikus. Bagaimana saya menghalangnya?

Selepas anda mengklik dalam medan nombor, roda tetikus mengubah nombornya selagi penuding berada di atas medan itu, dengan [[Ctrl]] dalam langkah kecil. Klik ruang kosong selepas menaip, dan medan itu tidak lagi bertindak balas. Untuk melindungi saiz secara kekal, pilih bahagian itu dan klik perisai di bahagian atas tetapannya ({{ui:contextMenu.lockShape}}) atau tekan [[Ctrl]]+[[Shift]]+[[L]]: bahagian itu masih boleh dialihkan, diputar dan dikumpulkan, tetapi saiznya kekal. Klik atau pintasan yang sama membuka kuncinya. Menahan [[Ctrl]] (atau [[Cmd]] pada Mac) sambil memutar roda tetikus tidak mengezum halaman pelayar di mana-mana bahagian editor; gunakan [[Ctrl]]+[[+]], [[Ctrl]]+[[−]] dan [[Ctrl]]+[[0]] jika anda mahu mengezum halaman itu sendiri.

Lagi: [Memilih](chapter:select-and-arrange#selecting)

### Mengapa pengumpulan gagal, atau mengapa hasilnya mempunyai celah?

Sama ada satu bahagian tidak tertutup, yang dinamakan dalam mesej, atau dua bahagian hampir bertemu tanpa benar-benar bersentuhan. Nyahkumpulkan, jajarkan bahagian-bahagian itu dengan tepat atau ubah sedikit saiz atau kedudukannya, kemudian kumpulkan semula. Mesh yang sangat padat melebihi had untuk memotong mesh yang diimport tidak akan dicantumkan sama sekali.

Lagi: [Mengumpulkan](chapter:solids-and-holes#grouping)

### Mengapa satu bahagian hilang apabila saya mengumpulkannya?

Dalam satu kumpulan, lubang memotong setiap pepejal di dalamnya yang disentuhnya. Bahagian yang sepatutnya berada di dalam lubang, contohnya sesendal di dalam lubang gerekan, turut terpotong jika anda mengumpulkan semuanya dalam satu langkah. Leraikan kumpulan itu semula dengan [[Ctrl]]+[[Shift]]+[[G]], kumpulkan badan bersama lubangnya dahulu, kemudian pilih kumpulan tersebut bersama bahagian itu dan kumpulkan sekali lagi. Lubang dalam kumpulan pertama itu kemudiannya hanya memotong apa yang ada di dalamnya.

Lagi: [Mengumpulkan](chapter:solids-and-holes#grouping)

### Mengapa saya tidak dapat menyahkumpul kumpulan?

Kumpulan atau berkas itu dikunci, atau bentuknya dikunci (mangga atau perisai di bahagian atas tetapannya menyala, dan mangga kelihatan di sebelah pemegang). Buka kuncinya dengan [[Ctrl]]+[[L]] (atau [[Ctrl]]+[[Shift]]+[[L]] untuk kunci bentuk), atau klik mangga atau perisai dalam tetapan atau senarai objek; selepas itu {{ui:editor.tool.ungroup}} ([[Ctrl]]+[[Shift]]+[[G]]) dan {{ui:inspector.separateParts}} berfungsi semula.

Jika pembahagian, penskalaan atau penyuntingan kumpulan ditolak dengan mesej yang menamakan bahagian di dalamnya, bahagian itu dikunci bentuknya (perisainya kelihatan apabila anda mengembangkan kumpulan dalam senarai objek). Pilih kumpulan dan tekan [[Ctrl]]+[[Shift]]+[[L]] atau klik perisainya untuk membuka kunci kumpulan dan semua bahagian terkunci bentuk di dalamnya sekaligus.

Lagi: [Mengumpulkan](chapter:solids-and-holes#grouping)

### Bagaimanakah cara mengubah satu bahagian di dalam kumpulan?

Pilih kumpulan itu dan tekan [[E]], atau klik dua kali padanya. Bahagian-bahagiannya kemudian terletak secara berasingan dan boleh diubah; apabila selesai, kumpulan dibina semula. Fillet dan chamfer yang dikenakan pada keseluruhan kumpulan akan hilang apabila ia dibina semula.

Lagi: [Mengedit kumpulan](chapter:solids-and-holes#editing-a-group)

### Bolehkah saya memautkan salinan supaya menukar satu menukar semuanya?

Tidak, dan itu disengajakan. Dalam layerling, anda bekerja terus dengan jasad: apa yang anda lihat ialah apa yang anda ada, dan menukar satu bahagian tidak pernah menukar bahagian lain secara senyap. layerling bukan program CAD parametrik dan tidak mahu menjadi satu. Pautan antara bahagian akan menimbulkan persoalan dalam hampir setiap alat (lubang dalam kumpulan, cermin, membulatkan satu salinan sahaja, eksport), menjadikan layerling lebih sukar digunakan, terutamanya bagi pemula, dan memerlukan kerja yang sangat banyak untuk dibina dan diselenggara. Untuk menukar banyak salinan sekali gus, pilih kesemuanya: saiz yang anda taip dalam tetapannya terpakai pada setiap satu, dan setiap satu kekal di tempatnya.

Lagi: [Mengubah beberapa bahagian serentak](chapter:select-and-arrange#mengubah-beberapa-bahagian-serentak)

### Mengapa zon terlindung tidak berfungsi apabila saya mengubah saiz bahagian dengan pemegangnya?

Zon terlindung hanya berfungsi dengan arahan yang menskala atau mengubah bentuk bahagian di sekelilingnya: {{ui:scalePercent.title}} (klik kanan pada bahagian), regangan dan {{ui:inspector.deformKeepingZones}} untuk tirus, pusingan atau condong. Jika anda menyeret pemegang atau menaip saiz, layerling menskala seluruh bahagian seperti biasa dan zon tidak mempunyai kesan. Semak juga bahawa zon bertindih dengan bahagian dan bahawa {{ui:inspector.keepShapeZone}} ditandakan dalam sifat zon.

Lagi: [Menskala mengikut peratus](chapter:select-and-arrange#menskala-mengikut-peratus)

### Bagaimanakah cara mendapatkan semula satu bahagian daripada keadaan terdahulu?

Buka paparan sejarah, gerakkan peluncur ke keadaan yang masih mempunyai bahagian itu, klik bahagian tersebut dan pilih {{ui:historyView.bringBack}}. Satu salinan akan masuk ke dalam reka bentuk semasa sebagaimana keadaan dan kedudukannya dahulu, dengan masa tertera pada namanya.

Lagi: [Melihat semula: paparan sejarah](chapter:select-and-arrange#looking-back-the-history-view)

### Bagaimanakah cara mengisi lubang yang tidak lagi saya perlukan?

Jika lubang itu masih sebahagian daripada satu kumpulan, pisahkan kumpulan itu dengan {{ui:editor.tool.ungroup}}, padam jasad yang membentuk lubang tersebut dan kumpulkan bakinya semula. Jika ia milik jasad itu sendiri, pilih jasad tersebut, klik {{ui:editor.tool.deleteFace}}, tahan [[Shift]] dan klik di dalam lubang supaya keseluruhan dindingnya dipilih, kemudian tekan [[Del]]: muka di sekelilingnya akan menutup jurang tersebut. Bagi lubang bersudut, klik setiap dinding, dan bagi lubang yang berdasar, klik dasarnya juga. Fail STL, OBJ atau 3MF yang diimport memerlukan {{ui:editor.tool.makeExact}} terlebih dahulu. Jika layerling memaklumkan bahawa jurang tidak dapat ditutup, letakkan pepejal anda sendiri ke dalam lubang dan kumpulkan kedua-duanya.

Lagi: [Memadam muka](chapter:edges-and-hollowing#memadam-muka)

### Bagaimanakah cara meletakkan lubang di tengah-tengah segi tiga?

{{ui:editor.tool.align}} sudah memusatkan {{ui:shape.polygon}} tiga sisi pada pusat geometri semula jadinya, iaitu titik yang sama jaraknya dari ketiga-tiga bucu tempat aci atau skru sepatutnya berada. Pusatkan lubang dengan {{ui:editor.tool.align}} dari kiri ke kanan dan hadapan ke belakang, dan ia akan duduk tepat di tengah tanpa perlu anjakan tambahan. Ketiga-tiga sisi {{ui:shape.polygon}} adalah sama panjang apabila {{ui:prop.length}} bersamaan {{ui:prop.width}} darab 0.866: dengan lebar 30 mm, panjangnya ialah 25.98 mm.

Lagi: [Meletakkan dan melaraskan bentuk](chapter:shapes#adding-a-shape)

### Mengapa garisan lakaran saya nipis dan putus-putus, dan mengapa tiada badan terhasil?

{{ui:sketch.construction}} dihidupkan dalam kumpulan {{ui:sketch.group.draw}}: garisan baharu ialah garisan binaan, dilukis nipis dan putus-putus serta tidak pernah menjadi sebahagian daripada badan. Matikannya dengan butangnya atau dengan [[6]] (semasa tiada garisan sedang dilukis). Garisan yang sudah dilukis menjadi biasa apabila anda mengklik padanya dan memilih {{ui:sketch.makeSolid}}; untuk beberapa garisan, tarik bingkai mengelilinginya dahulu dengan {{ui:sketch.select}}. Kemudian tutup garis luar dan klik {{ui:sketch.finishSketch}}.

Lagi: [Garisan binaan](chapter:sketches#construction-lines)

### Berapakah ketinggian badan daripada lakaran, dan bagaimanakah cara mengubahnya?

Tetapkan {{ui:sketch.extrudeHeight}} terus pada bar di bahagian atas lakaran (10 mm secara lalai) sebelum mengklik {{ui:sketch.finishSketch}}. Selepas itu anda juga boleh memilih jasad tersebut dan menukar {{ui:prop.height}} dalam sifatnya, sama seperti bentuk lain.

Lagi: [Membina badan daripadanya](chapter:sketches#making-a-body-from-it)

### Bagaimanakah cara mendapatkan sempadan di sekeliling nama, seperti ofset dalam LightBurn?

Pilih teks dan klik {{ui:nameTag.makeLayers}} di bahagian atas tetapannya: huruf kekal di atas, dan di bawahnya terletak lapisan yang lebih lebar dalam warnanya sendiri. Tetapkan sejauh mana setiap lapisan menjangkau melepasi huruf, buang lapisan dengan **–**, tandakan {{ui:nameTag.noHoles}} untuk bahagian belakang tanpa bukaan, dan tambahkan {{ui:nameTag.keyring}} jika perlu. Untuk badan lain, {{ui:editor.tool.offset}} dengan {{ui:offset.sideways}} ditandakan hanya membesarkan garis luar dan mengekalkan ketinggian.

Lagi: [Lapisan dan tag nama](chapter:text#layers-and-name-tags)

### Bagaimanakah cara mendapatkan jarak yang sama antara bahagian saya?

Pilih tiga atau lebih bahagian, tekan [[L]] ({{ui:editor.tool.align}}) dan klik titik lebih lebar yang mempunyai palang di kedua-dua sisinya, di sebelah titik tengah satu baris. Jarak antara tepi bersebelahan akan menjadi sama di semua tempat, walaupun saiz bahagian berbeza; bahagian pertama dan terakhir kekal di tempatnya. Jika kotak rata tempat bahagian itu berdiri turut dipilih dan lebih panjang dalam arah tersebut daripada kesemuanya, jurang ke tepi kotak itu juga menjadi sama. Untuk mengulang satu bahagian pada jarak yang anda taipkan, gunakan {{ui:editor.tool.array}}.

Lagi: [Jurang sekata](chapter:select-and-arrange#equal-gaps)

### Bagaimanakah cara menjadikan lantai badan yang dironggakkan lebih tebal daripada dindingnya?

Dalam tetingkap {{ui:editor.tool.hollow}}, hidupkan {{ui:shell.floorOwn}} dan tetapkan {{ui:shell.floorThickness}}, contohnya 4 mm di bawah dinding 2 mm. Jika badan itu sudah berongga, pilihnya dan buka {{ui:faceTool.title}} dalam kumpulan {{ui:editor.section.mirrorPattern}}, klik bahagian dalam lantai, pilih {{ui:faceTool.direction.out}}, biarkan {{ui:faceTool.inset}} pada 0 dan tetapkan {{ui:faceTool.depth}} kepada ketebalan tambahan, contohnya 2 mm untuk lantai 4 mm di bawah dinding 2 mm. Kemudian klik {{ui:faceTool.apply}}. Saiz luar kekal seperti sedia ada.

Lagi: [Menolak muka keluar atau ke dalam](chapter:select-and-arrange#pushing-a-face-out-or-in)

### Bagaimana saya membuat sisipan berpetak untuk laci?

Tambah sebuah kotak yang sedikit lebih kecil daripada bahagian dalam laci, klik {{ui:editor.tool.hollow}} dan biarkan hanya {{ui:shell.side.top}} terbuka. Buka {{ui:shell.extras}} dan hidupkan {{ui:shell.dividers}}: dengan {{ui:shell.dividersGrid}} anda menetapkan bilangan melintang dan memanjang, dengan {{ui:shell.dividersManual}} anda meletakkan setiap dinding sendiri, jadi petak boleh berbeza saiz. Kemudian klik {{ui:shell.apply}}. Untuk mengubah pembahagi kemudian, buka {{ui:editor.tool.hollow}} pada kotak itu sekali lagi.

Jika anda bermula daripada kotak luar, tandakan {{ui:shell.insert}}: pembahagi menjadi dulang berasingan yang muat di dalamnya. Laci dengan satu sisi terbuka hanya menerima dulang longgar tanpa pembahagi, jadi untuk laci berpetak, cetak sisipan sebagai bahagian tersendiri dan masukkannya.

Lagi: [Mengosongkan badan](chapter:edges-and-hollowing#mengosongkan-badan)

### Mengapa salinan corak bulatan begitu berjauhan antara satu sama lain?

Corak bulatan memutarkan salinan mengelilingi satu pusat, dan jarak dari bahagian ke pusat itu ialah jejarinya. Melainkan anda menetapkan pangsi putaran, pusat tersebut ialah bahagian tengah Platform. Oleh itu, bahagian yang berada jauh dari tengah akan menghasilkan bulatan yang besar. Untuk gelang yang rapat, tetapkan {{ui:array.centerX}} dan {{ui:array.centerY}} dalam corak kepada satu titik di sebelah bahagian itu, pada jarak yang sama dengan jejari gelang yang dikehendaki, atau klik satu muka berhampiran titik itu dengan {{ui:editor.tool.rotationPivot}} sebelum membuka corak.

Lagi: [Corak: baris dan bulatan](chapter:select-and-arrange#patterns-row-and-circle)

### Bagaimanakah cara membahagikan bahagian kepada lebih daripada dua kepingan?

Pilih bahagian itu, buka {{ui:split.title}}, kekal pada {{ui:split.modeSplit}} dan tetapkan {{ui:split.pieces}} kepada nombor dari 2 hingga 10. Semua potongan dibuat serentak dengan jarak yang sekata, dan setiap satunya mendapat penyambung yang anda tetapkan. Jika bahagian itu terlalu besar untuk pencetak anda, pilih {{ui:split.modeFit}} sebaliknya: ia memotong dalam X, Y dan Z serentak kepada bilangan kepingan paling sedikit yang muat pada platform.

Dengan lebih daripada dua kepingan, anda tidak boleh meletakkan setiap potongan secara manual. Untuk potongan pada kedudukan pilihan anda sendiri, biarkan {{ui:split.pieces}} pada 2 dan pisahkan, kemudian pilih kepingan yang ingin dipotong lagi dan pisahkan di tempat seterusnya.

Lagi: [Pembelahan](chapter:solids-and-holes#pembelahan)

### Bagaimanakah cara membahagikan sebahagian model sahaja, contohnya dinding rumah tanpa bumbung?

{{ui:split.title}} hanya memotong apa yang dipilih, dan satahnya sentiasa menembusi keseluruhannya. Jika bumbung ialah objek yang berasingan, pilih dinding sahaja dan pisahkan; bumbung kekal utuh. Jika kedua-duanya berada dalam satu kumpulan, klik {{ui:editor.tool.ungroup}} dahulu.

Jika rumah itu satu jasad sahaja, asingkan bumbung dahulu: tetapkan {{ui:split.orientation}} kepada **Z**, gerakkan satah betul-betul di bawah bumbung dan pisahkan. Kemudian pilih bahagian bawah sahaja dan pisahkan di tempat yang anda mahu. Untuk potongan kedua yang menyilang potongan pertama, pilih kedua-dua belahan.

Untuk memotong di satu tempat sahaja, contohnya jari pada sebuah figura, gunakan {{ui:shape.box}} sebagai alat pemotong. Tambahkannya, tetapkan kepada {{ui:inspector.hole}}, kemudian letakkan dan putarkannya supaya ia menutupi semua yang berada di seberang potongan dan tiada yang lain: permukaannya ialah satah potongan. Pilih model dan {{ui:shape.box}}, lalu klik {{ui:editor.tool.group}}. Untuk menyimpan cebisan yang dipotong sebagai bahagian tersendiri, biarkan {{ui:shape.box}} sebagai {{ui:inspector.solid}}, pilih kedua-duanya, klik {{ui:editor.tool.cutOut}} dengan model sebagai {{ui:cutOut.host}}, hidupkan {{ui:cutOut.keepBoth}} dan tetapkan {{ui:cutOut.clearance}} kepada 0.

Lagi: [Pembelahan](chapter:solids-and-holes#pembelahan)

### Bagaimanakah cara memilih separuh pembelahan mana yang mendapat pasak?

Dengan {{ui:split.connectors.plugs}}, {{ui:split.connectors.lip}}, {{ui:split.connectors.dovetail}} dan {{ui:split.connectors.snaps}}, pasak, bibir, lidah atau sirip sentiasa berada pada separuh di belakang anak panah satah potongan (separuh minus) dan lubang, lekuk, alur atau slot berada pada separuh yang ditunjuk anak panah (separuh plus). Klik {{ui:split.swapSides}} dalam tetingkap {{ui:split.title}} untuk memusingkan satah 180° di tempatnya — kedua-dua separuh bertukar peranan tanpa mengalihkan potongan. Ekor merpati menukarnya sendiri bagi potongan yang separuh bertanda tolaknya ada ruang untuk lebih banyak alur berbanding separuh bertanda tambah, seperti pada bahagian yang ditebalkan di satu sisi potongan sahaja, supaya setiap potongan mengekalkan lidahnya.

Lagi: [Pembelahan](chapter:solids-and-holes#pembelahan)

### Bagaimana saya membuat corong atau kon berongga?

Ambil {{ui:shape.loft}} daripada pustaka bentuk (di bawah {{ui:library.section.vessels}}). Tetapkan kedua-dua kontur kepada {{ui:loft.round}}, beri bahagian bawah dan atas lebar dan panjang masing-masing (dua diameter anda), tetapkan ketinggian dan {{ui:prop.loftWall}}, contohnya 3 mm: badan menjadi tiub yang terbuka di kedua-dua hujung. {{ui:prop.loftTopWall}} memberi bahagian atas dinding sendiri, anjakan dan kecondongan bahagian atas mencondongkannya ke tepi, seperti untuk muncung tuang, dan {{ui:prop.loftSegments}} menentukan betapa bulatnya.

Lagi: [Loft](chapter:threads-and-mechanics#loft)

### Bagaimanakah cara mendapatkan corak Voronoi pada mana-mana badan?

Pilih badan itu, klik {{ui:editor.tool.hollow}}, biarkan arah pada {{ui:shell.direction.inward}} dan hidupkan {{ui:shell.openWall}}: sel Voronoi dipotong menembusi seluruh dinding. {{ui:shell.openWallCell}} dan {{ui:shell.openWallWeb}} menentukan kehalusan corak. Jika sel tidak dapat dipotong, misalnya pada badan yang kecil atau leper, kecilkan sel itu. {{ui:shape.vase}} dan {{ui:shape.egg}} yang boleh dibuka mempunyai suis yang sama dalam tetapannya sendiri.

Jika corak hanya perlu berada pada permukaan, gunakan {{ui:inspector.surfaceTexture}} dengan corak {{ui:surfaceTexture.cells}}. Untuk plat rata bersel, gunakan {{ui:shape.patties}} dengan corak {{ui:patties.pattern.cells}}; dengan {{ui:prop.pattiesMode}} ditetapkan kepada {{ui:patties.mode.pieces}} dan dijadikan {{ui:inspector.hole}}, ia memotong sel ke dalam badan lain apabila kedua-duanya dikumpulkan.

Lagi: [Mengosongkan badan](chapter:edges-and-hollowing#mengosongkan-badan)

### Bagaimanakah cara mendapatkan corak Voronoi pada telur yang boleh dibuka?

Letakkan {{ui:shape.egg}}, pilih belahan berengsel, skru, sorong, klik atau pecah di bawah {{ui:prop.eggParts}}, kemudian hidupkan {{ui:shell.openWall}} terus dalam tetapan telur — {{ui:editor.tool.hollow}} tidak diperlukan kerana belahannya sudah berongga. Gelang cantuman, sambungan, buku engsel, tab, tapak rata dan lubang tali kekal bertutup, dan {{ui:shell.openWallSupportFree}} dihidupkan secara lalai untuk cetakan tanpa sokongan.

Lagi: [Telur](chapter:shapes#telur)

### Bagaimana saya menukar teks selepas membalutnya mengelilingi silinder?

Membalut menjadikan teks sebagai jejaring: tetapan teksnya hilang dan ia tidak boleh disunting lagi. Buat asal pembalutan dengan {{ui:editor.tool.undo}} ([[Ctrl]]+[[Z]]), ubah teks yang rata, dan balut semula dengan diameter yang sama; paparan sejarah boleh melihat lebih jauh ke belakang. Untuk selamat, gandakan teks rata sebelum membalut dan sembunyikan salinan itu: anda sentiasa boleh kembali kepadanya.

Lagi: [Membalut mengelilingi silinder](chapter:shapes#membalut-mengelilingi-silinder)

### Saya tidak jumpa satu bahagian lagi. Di mana ia?

Mungkin ia berada jauh di luar plat. Buka senarai objek ({{ui:editor.tool.showOutliner}} atau [[Ctrl]]+[[Shift]]+[[O]]), klik bahagian itu dan tekan [[F]]: paparan pergi kepadanya, sejauh mana pun ia berada. Untuk membawanya kembali ke plat, taip 0 pada {{ui:prop.positionX}} dan {{ui:prop.positionY}} di bawah {{ui:inspector.position}} dalam tetapannya. Jika mata di sebelah namanya dipotong garis, bahagian itu hanya tersembunyi; klik pada mata untuk memaparkannya semula.

Lagi: [Senarai objek](chapter:select-and-arrange#the-object-list)

### Bagaimanakah cara menaip unit atau peratusan dalam medan saiz?

Mana-mana medan panjang menerima unit selepas nombor (`mm`, `cm`, `m`, `in` atau `"`, `ft` atau `'`, `stud`) dan menukarnya kepada unit medan — termasuk pecahan inci (`1 5/8 in`), beberapa unit (`1 ft 2 in`) dan hasil tambah (`1 in + 3 mm`). Dalam lebar, panjang, tinggi dan diameter, peratusan dikenakan pada nilai semasa: `50%` membahagi dua, `110%` menambah sepersepuluh, dan `(40+10)%` juga berfungsi. Hasil tambah dengan tanda peratus seperti `10+10%` diabaikan kerana ia boleh bermaksud 10.1 atau 11 — taip `110%` atau `10*1.1` sebaliknya.

Lagi: [Bentuk](chapter:shapes#tetapan-bentuk)

### Bagaimanakah saya meletakkan teks atau bahagian di atas bahagian lain?

Pilih teks atau bahagian itu dan tekan [[C]], atau klik kanan padanya dan pilih {{ui:contextMenu.carry}}. Ia kemudian mengikut penunjuk tetikus dan terletak di atas muka di bawahnya, termasuk dasar kotak atau muka yang condong, seperti Cruise dalam Tinkercad. Satu klik meletakkannya, [[Esc]] membiarkannya di tempat asalnya. {{ui:editor.tool.layFlat}} melakukan perkara lain: ia memutar bahagian supaya muka yang anda klik terletak pada satah kerja.

Lagi: [Meletakkan rata pada muka](chapter:select-and-arrange#meletakkan-rata-pada-muka)

### Bagaimana saya membenamkan teks rata ke dalam bahagian lain?

Letakkan teks supaya ia masuk ke dalam bahagian itu sedalam yang anda mahu, dengan permukaan atasnya sama aras dengan permukaan. Pilih teks dan bahagian itu, klik {{ui:editor.tool.cutOut}}, biarkan {{ui:cutOut.clearance}} pada 0 dan klik {{ui:cutOut.apply}}: bahagian itu mendapat poket berbentuk huruf, dan teks kekal di dalamnya sama aras sebagai jasad tersendiri yang boleh anda warnakan berbeza atau cetak dengan filamen lain. Logo atau pepejal lain berfungsi dengan cara yang sama.

Lagi: [Memotong satu jasad keluar daripada jasad lain](chapter:solids-and-holes#cutting-one-body-out-of-another)

### Adakah senarai semua bentuk dan tetapannya?

Ya. [Katalog bentuk (PDF)](https://layerling.com/downloads/layerling-shapes-ms.pdf) menyenaraikan setiap bentuk dalam pustaka dengan semua tetapan: nilai permulaan, julat dan fungsinya. Ia dibuat semula pada setiap keluaran.

Lagi: [Semua bentuk sepintas lalu](chapter:shapes#semua-bentuk-sepintas-lalu)

### Bagaimanakah cara saya membenamkan logo ke dalam bahagian hingga kedalaman tertentu?

Letakkan logo, misalnya lakaran atau SVG yang diimport, di hadapan permukaan tempat ia hendak masuk, contohnya di atas penutup; kedua-duanya tidak perlu bersentuhan. Pilih logo dahulu, kemudian bahagian itu, dan klik {{ui:editor.tool.punch}}. Pilih {{ui:punch.depthLimit}}, tetapkan {{ui:punch.depth}}, contohnya 1 mm, dan klik {{ui:punch.apply}}: bahagian itu mendapat poket berdasar rata berbentuk logo. Logo kekal di tempatnya; padam atau sembunyikannya jika anda tidak memerlukannya lagi. Jika kepingan warna kedua perlu diletakkan di dalam poket itu, tetapkan {{ui:punch.clearance}} supaya ia muat.

Lagi: [Menebuk garis luar menembusi jasad](chapter:solids-and-holes#menebuk-garis-luar-menembusi-jasad)

### Bagaimanakah cara saya membina badan kapal atau fiuslaj daripada keratan rentasnya?

Lukis setiap keratan rentas sebagai lakarannya sendiri atau import sebagai SVG, masing-masing dengan satu garis luar. Susun secara mendatar, setiap satu pada ketinggian tempatnya di sepanjang badan kapal, pilih semuanya, sehingga dua belas, dan klik {{ui:editor.tool.loftSketches}}. {{ui:inspector.loftSmooth}} dalam tetapan memandu dinding dalam satu lengkungan melalui semuanya. Kemudian putar jasad yang siap untuk membaringkan badan kapal itu. Jika anda mahu mengubah keratan rentas kemudian, buka jasad itu dengan {{ui:group.edit}}.

Lagi: [{{ui:editor.tool.loftSketches}}](chapter:solids-and-holes#persilangan)

### Bagaimana saya menukar gambar menjadi puzzle?

Letakkan gambar sebagai gambar rujukan di atas plat rata dan klik {{ui:referenceImage.paint}} pada kadnya. Kemudian pilih plat itu dan klik {{ui:editor.tool.jigsaw}}. Warna kekal pada kepingan; untuk beberapa warna, eksport sebagai 3MF.

Lagi: [{{ui:editor.tool.jigsaw}}](chapter:solids-and-holes#puzzle)

### Bolehkah saya mencetak pustaka bentuk?

Ya. Bahagian [Semua bentuk sepintas lalu](chapter:shapes#semua-bentuk-sepintas-lalu) menyenaraikan setiap bentuk dalam pustaka mengikut bahagiannya dengan gambar dan nama. Butang di atasnya mencetak helaian ini secara berasingan atau menyimpannya sebagai PDF, dengan garisan di bawah setiap bentuk untuk nota anda sendiri.

Lagi: [Semua bentuk sepintas lalu](chapter:shapes#semua-bentuk-sepintas-lalu)

### Bagaimanakah cara menjadikan dua bahagian berulir sejajar apabila diketatkan?

Letakkan kedua-dua bahagian di atas satah kerja tepat seperti kedudukan semasa diskru ketat, dengan tanda sejajar dan muka hujung bersentuhan. Pilih kedua-dua bahagian dan jalankan {{ui:inspector.matchThreads}} daripada panel sifat, menu konteks atau carian arahan: layerling melaraskan {{ui:prop.threadStartAngle}} pada satu ulir supaya sisi beban bertaut kemas selepas kelegaan diambil. Selepas cetakan ujian ringkas, laraskan {{ui:prop.threadStartAngle}} mengikut baki darjah jika muka cetakan atau kaki gajah mengalihkan hentian sedikit.

Lagi: [Ulir untuk percetakan 3D](chapter:threads-and-mechanics#threads-for-3d-printing)

## Pencetakan dan eksport

### STL, 3MF, OBJ atau STEP: yang mana satu?

Untuk pencetak, pilih 3MF atau STL. 3MF mengekalkan setiap badan sebagai satu bahagian dengan nama dan warnanya; STL ialah satu mesh dalam satu warna. OBJ turut membawa warna. STEP adalah untuk program CAD lain: ia menyimpan geometri tepat bersama fillet dan chamfer.

Lagi: [Mengeksport](chapter:files-and-saving#exporting)

### Mengapa STL saya sepuluh kali terlalu besar atau terlalu kecil?

Fail STL tidak membawa unit, hanya nombor. layerling menulisnya dalam milimeter. Program yang membacanya sebagai sentimeter memaparkan model sepuluh kali lebih besar. Pilih milimeter semasa mengimport di situ, atau eksport 3MF, yang menyatakan unitnya. Jika 3MF juga terlalu besar, semak unit dalam layerling: dengan {{ui:scale.centimeters}} di bawah {{ui:workspace.title}}, 10 bermaksud 100 mm. Jika program membaca nombor itu sebagai inci, model kelihatan 25.4 kali terlalu besar: bahagian setinggi 3.5 inci (88.9 mm) masuk sebagai kira-kira 90 inci. Pilih milimeter di sana juga.

Lagi: [Mengeksport](chapter:files-and-saving#exporting)

### 3MF saya dibuka pada satu plat sahaja dalam slicer. Bagaimana mendapatkan satu plat bagi setiap bahagian?

3MF layerling tidak membawa plat sendiri: Bambu Studio dan OrcaSlicer hanya membaca plat daripada 3MF bersama tetapan projeknya, dan tetapan itu akan menggantikan profil pencetak, filamen dan proses anda sendiri, jadi eksport meninggalkannya. Selepas fail dibuka, tekan **Arrange** (A) dalam slicer: bahagian yang memenuhi hampir seluruh katil diletakkan satu pada setiap plat. Atau pilih {{ui:export.platesEach}} di bawah {{ui:export.plates}} semasa eksport: anda mendapat ZIP dengan satu 3MF bagi setiap plat, atau dengan {{ui:export.saveToShared}} fail-fail berasingan di dalam folder pelayan.

Lagi: [Mengeksport](chapter:files-and-saving#exporting)

### Bolehkah saya mereka bentuk sesuatu yang lebih besar daripada plat pencetak saya?

Ya: dalam {{ui:workspace.title}} di bawah {{ui:workspace.workplane}}, senarai {{ui:workspace.size}} mencapai 2000 × 2000 mm, dan {{ui:workspace.width}} serta {{ui:workspace.length}} masing-masing menerima sehingga 5000 mm. Untuk mencetak, buat salinan dahulu dengan {{ui:dashboard.openCopy}} dalam menu reka bentuk di halaman mula, kerana langkah seterusnya menjauhkan bahagian-bahagian itu antara satu sama lain. Dalam salinan itu, pilih pencetak anda di tempat yang sama di bawah {{ui:workspace.printer}}: setiap plat binaan kemudian sama besar dengan plat pencetak anda. Pilih bahagian yang terlalu besar dan potong dengan {{ui:split.modeFit}} dalam {{ui:editor.tool.split}}. Kemudian, tanpa memilih apa-apa, klik {{ui:editor.tool.buildPlates}} dan pada bar klik {{ui:plates.arrange}}; apa yang tidak muat pada satu plat kekal di tempatnya, dan [[D]] menurunkan bahagian terpilih yang tergantung di udara.

Lagi: [Plat binaan](chapter:view-and-workplane#plat-binaan)

### Bagaimanakah warna saya masuk ke dalam slicer?

Eksport 3MF. Setiap badan mengekalkan warnanya, dan badan yang dicat dengan beberapa warna membawa cat itu pada mukanya. Bambu Studio dan OrcaSlicer akan bertanya semasa dibuka tentang cara warna dipetakan kepada filamen anda. Setiap badan masuk pada filamen warnanya, yang boleh anda tukar dalam slicer; badan berbilang warna juga mempunyai muka yang dicat dengan filamen masing-masing, jadi OrcaSlicer dan slicer yang dibina berasaskannya turut mengambil warna tersebut. Tetingkap eksport menyenaraikan warna di bawah {{ui:export.colors.title}}, bernombor mengikut susunan slicer menjadikannya filamen 1, 2, 3 …: jika warna tertukar dalam cetakan, semak filamen mana yang diterima oleh setiap nombor. Dua warna yang kelihatan hampir serupa masih menjadi dua filamen; {{ui:export.colors.merge}} menjadikannya satu.
Mana-mana dua warna lain boleh disatukan di bawah {{ui:export.colors.combine}}: pilih warna yang mahu diganti dan warna yang menjadi gantinya. Ini juga membersihkan warna yang hampir seluruhnya telah anda cat semula, yang beberapa titik terakhirnya masih menghasilkan filamen tersendiri.
Mengimport 3MF ke dalam projek Bambu Studio yang sudah dibuka? Maka Bambu Studio mengekalkan filamen projek dan mewarna permukaan yang diwarnakan dengan nombor dalam fail: merah jambu yang menjadi filamen 2 dalam fail masuk pada filamen 2 projek. Jadi dalam tetingkap eksport, pilih bagi setiap warna nombor filamen tempat warna itu berada dalam pencetak anda. Reka bentuk menyimpan nombor ini; nombor yang tidak diambil oleh mana-mana warna menjadi filamen yang tidak digunakan dalam fail, dan {{ui:export.colors.renumber}} mengembalikan warna mengikut tertibnya.

Jika slicer anda, seperti Creality Print, tidak mengambil alih warna badan berasingan, pilih semua bahagian, klik {{ui:editor.tool.group}}, hidupkan {{ui:inspector.multicolor}} ([[Shift+M]]) dan eksport 3MF semula. Jika lapisan warna rata bertindan, lebih baik kekalkannya sebagai badan berasingan atau berkas: pada kumpulan, warna boleh meresap ke lapisan di bawah dalam slicer. STL tidak pernah membawa warna; PrusaSlicer 2.9 membaca warna cat 3MF (sehingga 15), manakala Cura mengabaikan warna 3MF dan memerlukan pertukaran warna mengikut ketinggian lapisan atau fail berasingan bagi setiap warna.

Lagi: [Mengecat dalam beberapa warna](chapter:shapes#painting-in-several-colours)

### Bagaimanakah saya mencetak dua bahan, seperti TPU dan PETG, supaya melekat bersama?

Hidupkan **beam interlocking** (saling kunci rasuk) dalam slicer: di tempat dua filamen bersentuhan, ia mencetak rasuk setiap satu ke dalam yang lain dan menukar arahnya setiap beberapa lapisan. OrcaSlicer, Bambu Studio dan PrusaSlicer 2.9 memilikinya; secara lalai ia dimatikan. Daripada layerling, ia memerlukan dua jasad yang bersentuhan tanpa celah: potong bahagian itu dengan {{ui:editor.tool.split}}, dengan {{ui:split.connectors}} ditetapkan kepada {{ui:split.connectors.none}}, beri setiap separuh warna sendiri dan eksport 3MF. Dalam slicer, kekalkan kedua-duanya sebagai bahagian satu objek. Supaya model itu sendiri turut memegangnya, pilih {{ui:split.connectors.dovetail}} sebagai ganti, tetapkan {{ui:split.connectorClearance}} kepada 0 dan matikan {{ui:split.dovetailChamfers}}. Cetak kepingan ujian kecil dahulu, kerana tidak semua pasangan bahan melekat sama baik.

Lagi: [Pembelahan](chapter:solids-and-holes#pembelahan)

### Bahagian saya tidak muat antara satu sama lain. Berapakah kelegaan yang diperlukan?

Biasanya 0.2 hingga 0.4 mm, bergantung pada pencetak. Ujian padanan mengukurnya: cetak plat kecil dengan tujuh lubang, cari lubang paling ketat yang masih membolehkan pin berpusing di dalamnya, dan masukkan nilai itu sebagai kelonggaran pencetak anda. Penutup, sambungan dovetail dan ulir baharu kemudian akan bermula daripadanya. Jika bahagian itu sudah masuk ke dalam satu sama lain dalam reka bentuk anda, pilih pasangan itu dalam senarai {{ui:editor.tool.clearance}} dan klik {{ui:fitPiece.make}}: hanya tempat yang perlu padan dipotong keluar sebagai dua kepingan kecil untuk dicetak dahulu.

Lagi: [Kelonggaran pencetak anda: ujian padanan](chapter:printing#your-printer-s-play-the-fit-test)

### Blok binaan saya terlalu ketat atau terlalu longgar. Bagaimanakah saya mencari kesesuaian yang betul?

Pilih satu blok dan klik {{ui:workspace.fitTestMake}} dalam tetapannya. Dua belas blok kecil diletakkan di atas plat, setiap satu dengan kesesuaian berbeza dan nombornya di bahagian hadapan. Cetak dan cuba pada blok yang anda ada. Masukkan nombor blok yang paling baik cengkamannya di bawah {{ui:brick.play}} pada satu blok dan klik {{ui:brick.playForAll}}: semua blok dalam reka bentuk mendapat kesesuaian ini, dan blok baharu bermula dengannya. Blok yang dikunci dan blok dalam kumpulan mengekalkan nilainya. Jika nombor lain memegang lebih baik di bahagian bawah, hidupkan {{ui:brick.playUnderOwn}} dan masukkannya di bawah {{ui:brick.playTubes}} / {{ui:brick.playPins}}. Jika blok tertanggal di tempat hanya tepinya duduk pada tonjolan, naikkan {{ui:brick.wall}}.

Lagi: [Blok binaan](chapter:shapes#blok-binaan)

### Bolt saya muat pada nat yang dicetak tetapi tidak pada lubang berulir. Mengapa?

{{ui:thread.bore}} dipotong dengan cara yang sama seperti {{ui:thread.nut}}, tetapi mempunyai tetapan sendiri dan tidak mengambil tetapan nat anda. Cara paling mudah: gandakan nat yang muat, tukar {{ui:inspector.threadRole}} kepada {{ui:thread.bore}}, yang mengekalkan {{ui:prop.clearance}} dan kelonggaran paksi, lalu tetapkan panjangnya. Kemudian {{ui:editor.tool.ungroup}} bahagian itu, gantikan ulir lama dengan yang ini dan {{ui:editor.tool.group}} semula. Ulir melalui bahagian tebal lebih panjang daripada dalam nat dan lebih ketat dipusing; jika masih tersekat, tambah 0.1 mm pada {{ui:prop.clearance}}.

Lagi: [Ulir untuk percetakan 3D](chapter:threads-and-mechanics#threads-for-3d-printing)

### Bolehkah saya memeriksa bahagian yang bergerak sebelum mencetaknya?

layerling tidak mensimulasikan pergerakan, sendi atau aliran, tetapi anda boleh memeriksa bahagian satu kedudukan demi satu kedudukan. {{ui:editor.tool.clearance}} menunjukkan bagi setiap pasangan sama ada bahagian bertindih, bersentuhan atau terlalu rapat. Bagi bahagian yang berputar, letakkan pangsinya pada paksi dengan {{ui:editor.tool.rotationPivot}}, taip sudut di bawah {{ui:inspector.rotation}} dan periksa semula. Cara ini hanya menemui perlanggaran pada kedudukan yang anda cuba.

Lagi: [Memeriksa kelegaan](chapter:measuring-and-notes#memeriksa-kelegaan), [Memutar dan menetapkan pangsi](chapter:select-and-arrange#memutar-dan-menetapkan-pangsi)

### Bagaimanakah cara saya memeriksa sebelum mencetak sama ada penutup muat pada kotaknya?

Pilih penutup atau kotaknya dan klik {{ui:editor.tool.clearance}}. Penutup yang dibuat dengan {{ui:editor.tool.lid}} mendapat barisnya sendiri, walaupun ia terletak di sebelah kotak: semakan menganggapnya tertutup pada kotak dan menunjukkan jurang paling sempit di sisinya. Jika penutup tidak dapat masuk, apa yang menghalang dipaparkan merah. Jika jurang terlalu sempit, buat semula penutup dengan nilai {{ui:lid.gap}} yang lebih besar. Penutup skru, bayonet, gelongsor, berengsel, berpengancing, bertali atau yang dibahagi disenaraikan sebagai {{ui:clearance.kind.unchecked}}; untuk itu, cetak sepasang ujian kecil.

Lagi: [Memeriksa kelegaan](chapter:measuring-and-notes#memeriksa-kelegaan)


### Bagaimanakah cara menukar penutup selepas saya mengubah kotak?

Pilih kotak atau kumpulan yang mengandungi kotak itu dan buka {{ui:editor.tool.lid}} semula: panel bermula daripada tetapan penutup sedia ada. Ubah apa yang anda mahu, contohnya {{ui:lid.slideSide}}, dan tekan {{ui:lid.apply}}: penutup diubah di tempatnya, lubang dan bahagian lain kekal, dan tiada penutup kedua dibuat. Hanya jika anda menyahkumpulan kumpulan kotak itu sendiri barulah penutup dibuat sebagai penutup baharu.

Lagi: [Penutup untuk jasad terbuka](chapter:edges-and-hollowing#penutup-untuk-jasad-terbuka)

### Engsel dan selak penutup: yang manakah harus saya pilih?

Bagi engsel di bawah {{ui:lid.hingeStyle}}, {{ui:lid.hingeStyle.outside}} terbuka paling luas serta menyokong klip tanpa pin {{ui:lid.hingeSnap}} dan penutup terpisah, {{ui:lid.hingeStyle.flush}} menyembunyikan buku engsel di dalam dinding (terbuka sekitar 140°), dan {{ui:lid.hingeStyle.pivot}} memutarkan penutup terbenam pada pin sisi (sekitar 95°). Pada kotak kecil, {{ui:lid.hingeDots}} tidak memerlukan pin yang boleh patah: dua bonjol masuk ke penutup dengan bunyi klik. Bagi selak di bawah {{ui:lid.latchStyle}}, {{ui:lid.latchStyle.draw}} menarik paling kuat (terbaik dengan {{ui:lid.gasket}}), {{ui:lid.latchStyle.snap}} dicetak terus pada penutup tanpa bahagian longgar, dan selak klip juga boleh dicetak di tempatnya dengan {{ui:lid.latchInPlace}}. Jika anda mencetak dengan PLA dan kerap membuka kotak, pilih {{ui:lid.latchStyle.turn}}, {{ui:lid.latchStyle.bolt}}, {{ui:lid.latchStyle.slider}} atau {{ui:lid.latchStyle.hook}} yang mengunci tanpa membengkokkan plastik.

Lagi: [Penutup untuk jasad terbuka](chapter:edges-and-hollowing#penutup-untuk-jasad-terbuka)

### Mengapa layerling menyatakan sesuatu bahagian tidak muat pada pencetak?

Bahagian itu terkeluar melepasi tepi Platform atau lebih tinggi daripada kemampuan binaan pencetak yang anda pilih. Ini hanyalah petunjuk dan boleh ditutup. Pilih pencetak anda dalam tetapan, atau potong bahagian yang terlalu besar dengan {{ui:editor.tool.split}}. Jika anda tidak mahu mesej itu, klik {{ui:status.bedOverhangOff}} di dalamnya.

Lagi: [Apabila sesuatu tidak muat](chapter:printing#when-something-does-not-fit)

### Bagaimanakah saya melaraskan dan membahagikan plat tapak Gridfinity untuk laci dan pencetak saya?

Pilih pencetak anda dalam {{ui:workspace.title}}, hidupkan {{ui:prop.gridfinityLargePlate}} (sehingga 16 × 16 unit) dan masukkan saiz dalaman laci pada {{ui:prop.gridfinityDrawerWidth}} dan {{ui:prop.gridfinityDrawerDepth}}: layerling mengisi laci dengan unit penuh 42 mm dan pelapik padu tolak kelegaan 0.5 mm. Kemudian klik {{ui:inspector.gridfinitySplit}} untuk memotong plat mengikut garisan sel kepada bilangan kepingan paling sedikit yang muat pada katil cetak, disambung dengan kunci {{ui:prop.gridfinitySwallowtail}}, klip {{ui:prop.gridfinityClipNotches}} atau tab {{ui:prop.gridfinityPuzzle}} tanpa bahagian longgar. Tandakan {{ui:inspector.gridfinitySplitOwnPlates}} untuk meletakkan setiap kepingan pada plat binaan sendiri, serta {{ui:inspector.gridfinitySplitStaggered}} atau {{ui:inspector.gridfinitySplitStrips}} apabila ditawarkan.

Lagi: [Gridfinity](chapter:threads-and-mechanics#gridfinity)

### Mengapa lubang di sisi cetakan mengendur di bahagian atasnya?

Lubang yang terletak mendatar perlu dijambatani di bahagian atasnya, dan filamen mengendur di situ. Lubang yang mempunyai puncak runcing di atas mengelakkan perkara itu, kerana setiap lapisan bertumpu pada lapisan di bawahnya. Untuk satu lubang, tambahkan bentuk {{ui:shape.teardrop}}, jadikannya lubang dan kumpulkan bersama bahagian tersebut. Untuk banyak lubang, buka {{ui:holePattern.title}} dan pilih {{ui:holePattern.form.teardrop}} sebagai {{ui:holePattern.form}}.

Lagi: [Lubang titisan](chapter:threads-and-mechanics#teardrop-hole)

### Bagaimanakah saya menjadikan pin nipis atau lubang skru lebih kuat?

Pin yang nipis sering patah di tempat ia bertemu dengan bahagian utama, kerana dinding slicer berakhir di situ dan hanya isian dalaman yang bersambung. Slot yang sangat sempit di dalam bahagian membantu: slicer meletakkan dinding tambahan di sekelilingnya, dan dari luar tiada apa yang kelihatan. Untuk pin, tambah dua bentuk {{ui:shape.box}} setebal 0.3 mm, silangkan kedua-duanya di tengah pin dan biarkan ia masuk kira-kira 10 mm ke atas ke dalam pin dan sama jauh ke bawah ke dalam bahagian. Jadikan kedua-duanya lubang dan kumpulkan bersama pin dan bahagian itu. Untuk lubang skru, letakkan {{ui:shape.tube}} dengan dinding 0.3 mm di sekelilingnya, jadikan ia lubang dan kumpulkan juga. Tinggalkan kira-kira 0.8 mm bahan antara slot dengan bahagian luar atau lubang skru, iaitu dua garisan bagi muncung 0.4 mm. Slot mesti kekal tertutup di dalam: tamatkannya sekurang-kurangnya 1 mm sebelum setiap permukaan, kerana tiub yang menembusi terus akan memotong sarung yang terpisah daripada bahagian. Berapa lebar slot yang diperlukan bergantung pada slicer dan muncung, jadi lihat pratonton lapisan dahulu. Jika tiada dinding tambahan kelihatan di situ, lebarkan sedikit slot tersebut.

Lagi: [Pengumpulan](chapter:solids-and-holes#grouping)

### Mengapakah alat acuan memberi amaran tentang potongan bawah (undercut), dan apakah yang boleh saya lakukan?

Potongan bawah ialah bahagian di mana model induk lebih lebar di atas garis pemisah berbanding di bawahnya, menyebabkan tuangan tegar tidak dapat keluar dari acuan tegar. {{ui:editor.tool.mold}} mewarnakan potongan bawah dengan warna merah dan {{ui:mold.direction.auto}} memilih arah bukaan dengan potongan bawah paling sedikit (anda juga boleh menyengetkan secara bebas dengan {{ui:mold.direction.free}}). Jika {{ui:mold.kind.twoPart}} masih tersangkut, alihkan {{ui:mold.parting}} ke garis paling lebar, putar model, tukar kepada {{ui:mold.pieces.four}} bagi lekukan di semua sisi, atau pilih acuan silikon fleksibel ({{ui:mold.kind.box}} atau {{ui:mold.kind.skin}}).

Lagi: [Acuan dan dai](chapter:edges-and-hollowing#acuan-dan-dai)

## Mengenai layerling

### Bagaimanakah layerling dibina, dan berapakah kosnya?

layerling dibangunkan sepenuh masa, setiap hari, bersama ejen AI. Satu ejen membina sesuatu perubahan, ejen lain melihatnya secara bebas, cuba mencari kesilapan dan mengujinya, kemudian ia dikembalikan kepada ejen pertama untuk dibetulkan. Itu berulang-alik melalui banyak pusingan, dan setiap pusingan mengambil masa yang lama, kerana setiap langkah disemak dengan betul sebelum apa-apa dikeluarkan. Modul yang disumbangkan oleh orang lain kepada layerling melalui semakan yang sama sepenuhnya, begitu juga laporan dan pull request daripada pengguna: AI mengusahakan semuanya.

layerling percuma, tidak memerlukan akaun dan akan kekal percuma. Namun membinanya tidak percuma: ejen AI di sebaliknya menelan banyak wang setiap bulan, dan layerling ialah kerja sepenuh masa yang perlu menyara hidup juga. [Sumbangan kecil](support:) membantu membayar semuanya: kerja AI, pelayan dan masa pembangun.

Lagi: [Menjalankannya sendiri](chapter:offline-and-install#running-it-yourself)

### Adakah layerling percuma, dan bolehkah saya menjual hasil yang saya reka dengannya?

layerling ialah perisian percuma di bawah lesen AGPL-3.0, tanpa akaun. Lesen tersebut adalah berkaitan program ini: sesiapa yang mengubah layerling dan menawarkannya kepada orang lain melalui rangkaian perlu menawarkan kod sumbernya juga. Ia tidak menetapkan sebarang syarat untuk model yang anda hasilkan. Fon dan model yang anda import mengekalkan lesen masing-masing.

Jika anda ingin menyokong projek ini, [sumbangan kecil](support:) membantu menampung kos pelayan dan pembangunan. Ia bersifat sukarela, dan tiada apa dalam layerling bergantung padanya.

Lagi: [Menjalankannya sendiri](chapter:offline-and-install#running-it-yourself)

### Bolehkah saya menggunakan layerling bersama kelas sekolah?

Ya. Di layerling.com atau dipasang sebagai aplikasi luar talian, sesebuah kelas boleh bermula tanpa akaun atau daftar masuk; {{ui:workspace.simpleMode}} (`?mode=simple`) mengecilkan bar alat untuk pelajar yang lebih muda, {{ui:workspace.classicLook}} menyamai grid dan pencahayaan Tinkercad, manakala fail `.lyl` permulaan boleh membawa [nota](chapter:measuring-and-notes#notes) langkah demi langkah serta [{{ui:editor.attachments}}](chapter:files-and-saving#attachments). Jika anda mengehos sendiri layerling pada rangkaian sekolah atau pelayan awan, `LAYERLING_SHARED_PROJECTS_DIR` bersama `LAYERLING_NEW_DESIGNS_ON_SERVER=always` menyimpan semua reka bentuk pada pelayan, pelajar boleh membuka templat melalui {{ui:dashboard.openCopy}}, dan `LAYERLING_USER_HEADER` di belakang Basic Auth atau SSO sekolah mengasingkan setiap pelajar ke dalam `.users/<user>/` pada pelayan.
Dengan `LAYERLING_TEACHERS`, guru yang dinamakan di situ turut melihat folder {{ui:shared.studentsFolder}} dan membuka reka bentuk setiap pelajar sebagai salinan, tanpa mengubah fail pelajar.

Lagi: [Menggunakan layerling di sekolah dan bilik darjah](chapter:offline-and-install#using-layerling-in-schools-and-classes)

### Bagaimanakah cara melaporkan pepijat atau membuat permintaan?

{{ui:editor.bugReport}} di bahagian footer menyimpan fail ZIP bersama reka bentuk serta teks ringkas mengenai versi, alamat web dan pelayar; tiada maklumat peribadi di dalamnya, kecuali alamat web jika anda menjalankan salinan anda sendiri. Lampirkannya di forum atau dalam perbincangan di GitHub. Soalan dan cadangan amat dialu-alukan di kedua-duanya.

Lagi: [Melaporkan pepijat](chapter:files-and-saving#reporting-a-bug) dan [Bantuan dan maklum balas](chapter:offline-and-install#help-and-feedback)

### Di manakah saya boleh memuat turun logo layerling?

Tanda ikon, tanda nama untuk latar cerah dan gelap serta ikon aplikasi tersedia sebagai SVG, PNG lutsinar dan satu arkib ZIP di [halaman logo](/logos.html?lang=ms). Anda dialu-alukan menggunakannya dalam video, tutorial, artikel atau hantaran forum tentang layerling. Halaman yang sama juga ada sepanduk profil, contohnya untuk MakerWorld, dan lencana “Made in layerling.com” untuk sudut foto model anda.

Lagi: [Bantuan dan maklum balas](chapter:offline-and-install#help-and-feedback)
