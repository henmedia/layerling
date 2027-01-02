---
title: Membina dengan AI (MCP)
summary: Bagaimana pembantu AI seperti Antigravity, Claude atau Codex mencipta dan mengubah suai bentuk, mengumpulkannya serta mengambil gambar paparan dalam editor anda yang terbuka.
---

layerling dilengkapi dengan pelayan MCP. MCP ialah satu piawaian yang membolehkan pembantu AI menggunakan alatan dalam program lain. Melaluinya, klien AI seperti Antigravity, Claude atau Codex dapat melihat tab editor yang terbuka dan bekerja di dalamnya: ia mencipta bentuk, mengubah dimensi, mengumpul, memotong, membulatkan bucu, membaca maklumat adegan dan mengambil gambar paparan. Anda terangkan bahagian yang diingini, AI membinanya, dan anda boleh memerhati serta mencelah pada bila-bila masa.

Jambatan antara klien AI dan editor berjalan **secara setempat pada komputer anda**. Namun, perlu diingat: apa yang dibaca oleh AI, iaitu adegan dan gambar paparan, akan dihantar kepada penyedia klien AI anda, sama seperti input lain di situ.

> **Penting:** Jambatan MCP wujud dalam pelayan pembangunan yang anda mulakan sendiri pada komputer anda. Di layerling.com dan dalam pemasangan dengan pengehosan statik, ciri ini dimatikan. Salinan yang anda hoskan sendiri, seperti imej Docker pada NAS, boleh menghidupkannya menggunakan token akses; lihat "Salinan pada NAS atau pelayan" di bawah.

> **Cara paling mudah: minta AI anda lakukan.** Berikan alamat projek ini kepada pembantu AI anda, `https://github.com/henmedia/layerling`, dan tulis: "Saya mahu membina model 3D bersama anda dalam layerling melalui pelayan MCP-nya. Sila sediakan semuanya pada komputer saya." Ia akan memuat turun dan memasang layerling, menyambungkan dirinya kepada pelayan MCP dan memaklumkan anda apabila sedia. Ini memerlukan AI yang boleh bekerja pada komputer anda, seperti tab Code dalam aplikasi Claude, Claude Code, Codex, Antigravity atau Grok Build; sembang dalam pelayar tidak boleh memasang apa-apa. Jika tidak berjaya, ikuti langkah di bawah.

## Langkah demi langkah untuk pemula

Anda tidak perlu tahu apa-apa tentang pengaturcaraan untuk melakukan ini.

**Atau lakukannya sendiri, pada Windows dengan aplikasi Claude, dalam lima langkah:**

**1. Pasang layerling.** Buka menu Start, taip `PowerShell` dan buka Windows PowerShell. Salin baris ini, tampalkannya ke dalam tetingkap dengan klik kanan dan tekan Enter:

```powershell
irm https://raw.githubusercontent.com/henmedia/layerling/main/scripts/windows-quickstart.ps1 | iex
```

Ia memasang keperluan layerling, memuat turun layerling ke dalam folder `layerling` dalam folder pengguna anda (`C:\Users\<your name>\layerling`) dan membukanya dalam pelayar anda. Kali pertama ini mengambil masa beberapa minit.

![Windows PowerShell dengan baris tersebut sudah ditampal. Tekan Enter, dan ia akan bermula.](still:ai-quickstart-powershell)

**2. Pastikan layerling terus berjalan.** layerling berjalan selagi tetingkap PowerShell kekal terbuka, dan AI hanya boleh membina semasa ia berjalan. Lain kali, klik dua kali "Start layerling" pada desktop anda.

**3. Pasang aplikasi Claude.** Pasang aplikasi Claude untuk Windows dan log masuk. Tab Code yang digunakan dalam langkah seterusnya adalah sebahagian daripada pelan Claude berbayar.

**4. Buka folder layerling dalam tab Code.** Dalam aplikasi Claude, tukar ke Code di bahagian atas dan pilih folder `layerling` dalam folder pengguna anda sebagai folder untuk bekerja. layerling sudah menyediakan segala yang diperlukan Claude untuk mencari alatannya. Jika Claude bertanya sama ada ia dibenarkan menggunakan pelayan MCP "layerling" bagi folder ini, benarkan.

**5. Beritahu Claude apa yang hendak dibina.** Contohnya: "Gunakan alatan layerling dan binakan saya satu kotak bulat, berdiameter 60 mm dan tinggi 40 mm, dengan ketebalan dinding 2.5 mm." Jika tiada editor dibuka, Claude akan membuka satu dalam pelayar anda, membina kotak itu di situ langkah demi langkah dan mengambil gambar untuk menyemak kerjanya. Anda boleh memerhati dan mengubah apa sahaja sendiri pada bila-bila masa.

**Pada Mac** caranya adalah sama, dengan perubahan berikut. Dalam langkah 1, buka aplikasi Terminal (tekan Cmd+Space, taip `Terminal` dan tekan Enter), tampal baris ini dan tekan Enter:

```bash
curl -fsSL https://raw.githubusercontent.com/henmedia/layerling/main/scripts/mac-quickstart.sh | sh
```

Jika Git atau Node.js tiada, ia akan memberitahu anda apa yang perlu dipasang (macOS menawarkan Git dalam satu tetingkap, manakala Node.js tersedia sebagai pemasang daripada nodejs.org); selepas itu jalankan semula baris yang sama. Dalam langkah 2, pintasan pada desktop anda juga dipanggil "Start layerling". Dalam langkah 3, pasang aplikasi Claude untuk Mac.

> **Petua:** Jika ada sesuatu yang tidak berfungsi, beritahu Claude apa yang anda lihat. Ia boleh membaca ralat tersebut dan biasanya membaikinya sendiri. Jika tiada apa-apa berlaku dalam editor, semak dahulu sama ada layerling masih berjalan (langkah 2).

## Persediaan

Cuba cara paling mudah di bahagian atas bab ini dahulu: berikan alamat projek kepada AI anda dan biarkan ia menyediakan semuanya. Langkah-langkah di bawah adalah untuk melakukannya secara manual, atau apabila cara tersebut tidak berjaya.

1. Dapatkan layerling daripada [GitHub](https://github.com/henmedia/layerling) dan mulakannya dalam folder projek dengan `npm run dev`. Node.js mesti dipasang. Pada Windows, baris mula pantas dalam README akan menguruskan perkara itu.
2. Buka tab editor, contohnya `http://127.0.0.1:3000/?editor=1`. Anda boleh menyerahkannya kepada AI: apabila tiada editor dibuka, alatan pertama yang memerlukannya akan memulakan pelayar anda dengan editor dan menunggu sehingga ia bersambung. Itu berfungsi untuk layerling pada komputer anda sendiri; salinan pada NAS atau pelayan memerlukan anda membuka editor tersebut. Tetapkan `LAYERLING_MCP_OPEN_EDITOR=0` untuk pelayan MCP bagi mematikannya.
3. Sambungkan klien AI anda ke pelayan MCP. Klien akan memulakannya sendiri dengan `node scripts/layerling-mcp-server.mjs`.

### Claude Code

Tiada apa yang perlu dipasang: projek ini menyertakan `.mcp.json` yang mendaftarkan pelayan tersebut, serta skill di bawah `.claude/skills/layerling-mcp-skill`. Buka folder layerling dalam Claude Code dan minta, contohnya: "Gunakan alatan MCP layerling untuk menyenaraikan editor saya yang terbuka dan memeriksa adegan."

### Claude Desktop

Claude Desktop tidak membaca fail projek. Masukkan pelayan ke dalam konfigurasinya sendiri. Sebagai templat, gunakan `docs/mcp/claude-desktop-config.example.json` dalam projek, dan gantikan laluan skrip dengan laluan mutlak pada komputer anda. Kemudian mulakan semula Claude Desktop.

### Codex

Salin skill daripada `docs/skills/layerling-mcp-skill` ke dalam folder skill Codex anda, masukkan pelayan ke dalam konfigurasi Codex anda menggunakan `docs/mcp/codex-config.example.toml`, dan mulakan semula Codex.

### Antigravity

Google Antigravity (aplikasi, dan `agy` pada baris perintah) mencari sendiri skill dalam folder projek di bawah `.agents/skills/layerling-mcp-skill`. Masukkan pelayan ke dalam konfigurasi global Antigravity `~/.gemini/config/mcp_config.json` (dalam aplikasi di bawah Customizations › Installed › MCP Servers), menggunakan `docs/mcp/antigravity-config.example.json` sebagai templat dengan laluan mutlak ke skrip pada komputer anda; Antigravity tidak membaca fail pelayan daripada folder projek. Kemudian mulakan perbualan baharu, dan mulakan semula Antigravity jika alatan tidak muncul. Gemini CLI tidak lagi berfungsi untuk akaun Google peribadi sejak Jun 2026; Antigravity menggantikannya.

### Grok Build

Grok Build, alat baris perintah xAI (`grok`), juga membaca `.mcp.json` projek: mulakannya dalam folder layerling dan pelayan sudah tersedia di situ. Di tempat lain, tambahkannya dengan `grok mcp add layerling -- node /path/to/layerling/scripts/layerling-mcp-server.mjs`, menggunakan laluan mutlak pada komputer anda. Sembang Grok di laman web, dalam aplikasinya atau di X tidak boleh melakukan ini, kerana ia tidak boleh memulakan apa-apa pada komputer anda. Kami belum mencuba Grok Build sendiri lagi.

Arahan terperinci bagi setiap klien terdapat dalam [README di GitHub](https://github.com/henmedia/layerling/blob/main/README.md#layerling-mcp-skill).

## Salinan pada NAS atau pelayan

Salinan yang anda hoskan sendiri boleh membenarkan klien AI mengawal editornya yang terbuka melalui rangkaian. Ciri ini dimatikan secara lalai, kerana sesiapa yang dapat mengawal jambatan tersebut boleh membaca dan mengubah reka bentuk yang terbuka. Pada pelayan, tetapkan `LAYERLING_MCP_REMOTE` kepada `true` dan `LAYERLING_MCP_TOKEN` kepada rahsia sekurang-kurangnya 16 aksara (untuk imej Docker dalam `environment:` pada fail compose; tiada binaan semula diperlukan). Buka tab editor bagi salinan tersebut dan biarkannya terbuka, serta berikan klien MCP alamat dan token yang sama: `LAYERLING_URL=http://nas:3000` dan `LAYERLING_MCP_TOKEN=<the token>`.

Hanya klien yang mempunyai token boleh menyenaraikan atau mengawal editor. Halaman editor tidak memerlukannya, tetapi ia hanya diterima di bawah alamat atau nama yang hanya boleh digunakan oleh rangkaian anda sendiri (alamat IP, nama tanpa titik, atau nama yang berakhir dengan `.local`, `.lan`, `.home`, `.internal`, `.localdomain`, `.home.arpa` atau `.localhost`); domain sebenar di belakang proksi terbalik perlu dimasukkan ke dalam `LAYERLING_MCP_ALLOWED_HOSTS`. Gunakannya pada rangkaian yang anda percayai, dan gunakan HTTPS di luar rangkaian tersebut. README mengandungi butiran lanjut.

## Apa yang boleh dilakukan oleh AI

AI berfungsi menggunakan fungsi yang sama seperti anda, melalui laluan yang sama seperti pengendalian anda dalam editor. Fungsi baharu layerling mendapat tindakan MCP masing-masing serta-merta. Alat yang tersedia:

| Alat | Fungsinya |
| --- | --- |
| `layerling_list_editors` | menyenaraikan tab editor yang terbuka |
| `layerling_rename_project` | menamakan projek, sama seperti ikon pensel di sebelah nama projek |
| `layerling_open_editor` | membuka tab editor baharu dalam pelayar lalai anda dan menunggu sehingga ia bersambung (pada komputer anda sendiri sahaja) |
| `layerling_read_scene` | membaca latar, pilihan, unit dan dimensi tepat bagi semua objek |
| `layerling_list_objects` | menyenaraikan semua objek bersama dimensi, kedudukan, putaran dan id |
| `layerling_select_objects` | memilih objek |
| `layerling_hide_others` | menyembunyikan segala-galanya kecuali pilihan atau objek yang diberikan, dalam satu langkah buat asal |
| `layerling_delete_objects` | memadamkan objek |
| `layerling_move_object` | mengalihkan objek ke tempat lain dalam senarai objek |
| `layerling_shape_settings` | memberikan tetapan bagi satu atau lebih jenis bentuk, bersama unit dan hadnya; AI menyemaknya sebelum menetapkannya |
| `layerling_create_shape` | mencipta bentuk: kotak, silinder, teks (termasuk melengkung), bebenang, gear, jasad lakaran dan semua yang lain. Dengan `wheelCompanion`, tayar disertakan dengan rim yang sepadan, atau rim dengan tayarnya. |
| `layerling_import_file` | mengimport fail sebagaimana tetingkap import melakukannya, OBJ atau 3MF berwarna sebagai satu jasad bagi setiap warna, 3MF dengan beberapa objek sebagai satu jasad bagi setiap objek, jasad yang hanya tertutup dengan semua warnanya bersama sebagai satu jasad bercat |
| `layerling_add_font` | menambah fon tersendiri untuk teks daripada fail TrueType, OpenType atau WOFF; ia kekal dalam pelayar, reka bentuk hanya menyimpan A hingga Z, a hingga z dan aksara lain yang digunakannya |
| `layerling_list_fonts` | menyenaraikan fon terbina dalam dan fon tersendiri, bersama id dan nama |
| `layerling_import_mesh` | membawa jejaring segi tiga ke dalam reka bentuk |
| `layerling_update_object` | menukar dimensi, kedudukan, warna, nama, pepejal atau lubang dan segala perkara lain yang membentuk bentuk itu, termasuk tepi huruf bagi teks; folder dalam senarai objek |
| `layerling_align_objects` | menjajarkan objek antara satu sama lain |
| `layerling_scale_objects` | menskalakan objek mengikut peratusan, secara bersama atau setiap satu di tempatnya, atau kepada skala model seperti 1:87 |
| `layerling_lay_flat` | meletakkan objek dengan satu permukaan rata di atas plat |
| `layerling_place_on_face` | meletakkan objek di atas satu permukaan objek lain, termasuk permukaan condong, seperti kekunci C |
| `layerling_perforate_face` | memotong corak lubang ke dalam permukaan rata atau mengelilingi dinding silinder, tiub atau gerek; lubang tersebut kekal sebagai lubang yang dikumpulkan bersama jasad |
| `layerling_thread_insert` | membuat lubang untuk sisipan bebenang tekan panas (M2 hingga M8, 1/4-20 atau saiz anda sendiri) pada permukaan rata atau dinding luar silinder atau tiub, selepas menyemak bahawa dinding di sebelah lubang dan kedalaman di belakangnya mencukupi; lubang itu kekal sebagai lubang yang dikumpulkan bersama jasad; `spots` membuat beberapa sekali gus, dalam baris, dalam bulatan, sepanjang tepi, di penjuru atau mengelilingi dinding, dan yang sama pada sisi lain |
| `layerling_magnet_pocket` | memotong poket untuk magnet bulat (2 × 1 hingga 12 × 3 mm atau saiz anda sendiri) dengan takungan gam yang lebih sempit di bawahnya pada permukaan rata atau dinding luar silinder atau tiub, selepas semakan yang sama, dan poket yang sama menghadapnya pada bahagian yang bertemu dengan permukaan tersebut; setiap satunya kekal sebagai lubang yang dikumpulkan bersama bahagiannya; `spots` membuat beberapa sekali gus, seperti untuk sisipan bebenang |
| `layerling_drilling_jig` | membuat jig gerudi bercetak untuk satu permukaan: lubang pandu di lokasi yang anda susun atau di lubang bulat yang ada pada permukaan itu, untuk M2 hingga M8, skru inci dan skru kayu atau mata gerudi anda sendiri, dengan penahan, pin atau kolar yang menentukan kedudukannya, serta ruang untuk bushing keluli jika mahu; pada dinding bulat ia menjadi pelana atau sarung. Jasad tidak berubah |
| `layerling_sweep_sketch` | menarik keratan rentas segi empat tepat atau bulat sepanjang laluan titik sebagai satu jasad tepat; laluan tertutup membentuk gelang |
| `layerling_push_face` | menolak permukaan rata keluar atau memotong poket ke dalamnya, atau beberapa permukaan bagi satu jasad serentak (`targetFaces`), dengan inset dari tepi dan jejari sudut; bahagian baharu itu ialah jasad lakaran yang dikumpulkan bersama jasad tersebut, atau jasad bebas tersendiri dengan `separate` |
| `layerling_paint` | mengecat bahagian jasad dengan warna tersendiri untuk cetakan berbilang warna (Cat): mengisi permukaan sehingga ke tepi tajamnya, tampalan bulat, sapuan berus sepanjang laluan, jalur mendatar pada suatu ketinggian, laso yang dilukis dalam paparan rata, atau mengisi jurang kecil yang tersesat; memadam, mengosongkan; disimpan bersama jasad dan ditulis ke dalam 3MF sebagai permukaan bercat; menggantikan satu warna dengan warna lain di semua tempat; melicinkan sempadan antara warna, dan mencerminkan sapuan ke sisi jasad yang satu lagi |
| `layerling_support_rib` | menegakkan rusuk sokongan nipis di bawah permukaan bawah bahagian yang dicetak condong pada satu tepi, dengan jambatan setinggi satu lapisan (Rusuk sokongan) |
| `layerling_stencil_bridges` | memegang bahagian plat dengan teks tebuk yang akan terjatuh, dengan jambatan yang dikumpulkan bersama plat, selebar dan setinggi yang ditetapkan (Jambatan stensil) |
| `layerling_mate_faces` | membawa satu permukaan objek bertemu dengan satu permukaan objek lain, bersemuka atau sejajar rata, meletakkan dua permukaan bulat pada satu paksi, atau mengalihkan satu titik (atau sehingga tiga pasangan titik) ke atas titik sasaran |
| `layerling_open_group` | membuka kumpulan supaya bahagiannya boleh diubah satu demi satu, termasuk kumpulan di dalam kumpulan yang terbuka |
| `layerling_close_group` | menutupnya semula ("Selesai") atau membatalkan |
| `layerling_add_to_group` | memasukkan objek bebas ke dalam kumpulan tanpa membukanya |
| `layerling_take_out_of_group` | mengeluarkan satu bahagian daripada kumpulan tanpa membukanya |
| `layerling_group_objects` | mengumpulkan objek |
| `layerling_ungroup_objects` | meleraikan kumpulan |
| `layerling_boolean_cut` | memotong pepejal menggunakan lubang |
| `layerling_intersect_objects` | mengekalkan hanya bahagian yang dikongsi oleh objek (Persilangan) |
| `layerling_hull_objects` | membalut objek menjadi satu jasad cembung, seolah-olah dibalut kecut (Selubung) |
| `layerling_blend_objects` | membuat objek bersambung dengan lembut, dengan isian bulat di antaranya (Adun) |
| `layerling_make_adapter` | membuat penyesuai antara dua badan: badan baharu dari hujung yang satu ke hujung yang lain, padat atau dengan laluan (Penyesuai) |
| `layerling_cookie_cutter` | membuat pemotong biskut daripada objek: dinding dengan tepi pemotong dan bingkai di sekeliling garis luar terpantul (Pemotong biskut); atau pemotong terbuka dengan plat cap berasingan dan pemegang (`stamp: true`) |
| `layerling_flexi_joints` | memotong jasad rata kepada pautan dengan sendi bercetak terus di tempat yang berayun ke sisi atau melipat ke atas dan ke bawah (Sendi fleksibel) |
| `layerling_jigsaw_puzzle` | memotong badan rata dengan apa-apa garis luar menjadi kepingan puzzle, bersama cat dan bahagian timbulnya, dengan dulang dan nombor di belakang jika dikehendaki (Puzzle) |
| `layerling_make_lid` | membuat penutup untuk jasad yang terbuka di atas: ditolak masuk, menutup bahagian atas atau rata, dengan padanan pilihan anda dan magnet jika mahu (Penutup) |
| `layerling_make_mold` | membuat acuan atau dadu daripada model induk: acuan dua bahagian untuk tuangan (juga empat bahagian, dituang melalui kelim, dengan lubang sumbu), kotak tuangan silikon, acuan kulit silikon bersama cangkerangnya, acuan teras untuk bekas, dua bekas untuk menuang separuh bahagian acuan, acuan tuangan slip plaster berkeping dengan kotak bercetak untuk menuangnya, acuan terbuka, atau cop dan dadu untuk kepingan; ia menjawab dengan bahan yang perlu dibancuh (Acuan & dadu) |
| `layerling_bar_between_points` | membuat batang antara dua titik, iaitu silinder dengan diameter dan panjang yang melepasi setiap titik (Batang di sepanjang ukuran) |
| `layerling_make_cable_channel` | menjalankan saluran bulat untuk kabel melalui jasad dari pintu masuk ke pintu keluar, mencari laluannya sendiri dengan selekoh lembut (Saluran kabel) |
| `layerling_loft_sketches` | menggabungkan 2 hingga 12 badan lakaran menjadi loft, lurus dari satu garis luar ke yang seterusnya atau licin melalui semuanya (Loteng lakaran) |
| `layerling_separate_parts` | mengasingkan bentuk kepada bahagian longgarnya, jasad lakaran kepada satu jasad bagi setiap garis luar |
| `layerling_split_objects` | memotong pepejal atau lubang kepada dua bahagian dengan satu satah |
| `layerling_list_edges` | menyenaraikan tepi CAD sebenar bagi sesuatu objek |
| `layerling_apply_edge_treatment` | menyerong (chamfer) atau membulatkan (fillet) tepi yang dipilih |
| `layerling_change_edge_treatment` | menukar saiz serongan atau fillet yang sudah ada pada jasad; yang lebih baharu dipasang semula |
| `layerling_add_moulding` | memasang kornis, papan skirting atau bingkai di sepanjang tepi yang dipilih, sebagai jasad tersendiri |
| `layerling_hollow_object` | mengeronggakan jasad dengan dinding yang sekata |
| `layerling_cut_out` | memotong satu atau lebih pepejal keluar daripada pepejal lain supaya ia sepadan: bahagian itu kekal (`partId` atau `partIds`), salinan yang dibesarkan mengikut kelegaan ditolak daripada jasad lain; dengan `keepBoth` (untuk satu bahagian) bahagian itu menjadi bentuk pemotong dan jasad dipotong kepada dua kepingan di tempatnya; `removeLoose` turut membuang kepingan longgar di dalam pemotong berongga |
| `layerling_punch` | menebuk garis luar satu pepejal, dilihat sepanjang paksi x, y atau z, menembusi terus pepejal lain atau sedalam `depth` mm; penebuk kekal dan tidak perlu menyentuhnya; untuk tebukan tembus, `removeLoose` membuang teras longgar di dalam garis luar berongga |
| `layerling_break_bricks` | memecahkan dinding dengan bata berasingan di tempat yang ditutupi jasad lain, sehingga menjadi runtuhan |
| `layerling_offset_object` | membina kelegaan bagi padanan tekan: membesarkan atau mengecilkan pepejal, atau menambah salinan yang dibesarkan sebagai lubang, atau mengalihkan bahagian sisi sahaja |
| `layerling_list_faces` | menyenaraikan permukaan bagi jasad tepat |
| `layerling_delete_faces` | memadamkan permukaan dan menutup ruang kosong |
| `layerling_array_objects` | menggandakan dalam satu baris, dalam grid atau pada bulatan |
| `layerling_bundle_objects` | memberkas objek seperti Ctrl+B: ia bergerak bersama, mengekalkan warna dan jenisnya serta dieksport secara berasingan |
| `layerling_layer_text` | menukar teks kepada susunan lapisan untuk cetakan berbilang warna (huruf, bingkai lebih lebar, plat tanpa lubang) atau membina semula susunan itu, dengan lubang cincin kunci, bucu bagi setiap lapisan dan tepi huruf bulat atau serong; dengan senarai nama, satu tag bagi setiap nama; `flush` menenggelamkan lapisan ke dalam lapisan bawah supaya semua warna berakhir pada satu permukaan rata (benar, palsu atau kedalaman 0.2 hingga 5 mm) |
| `layerling_text_block` | membuat blok teks: satu teks menjadi baris pertama daripada beberapa baris, setiap satunya teks tersendiri di bawah baris di atasnya, dijajarkan kiri, tengah atau kanan, setiap baris sama saiz atau lebih kecil |
| `layerling_layer_icon` | menukar ikon SVG (teks fail, atau jasad lakaran yang tersemperit) menjadi tag ikon berlapis untuk cetakan berbilang warna - ikon, bingkai lebih lebar, plat tanpa lubang - atau membinanya semula dengan lebar atau lapisan baharu; dengan kiraan ia memenuhi plat dengan salinan; `flush` menenggelamkan lapisan ke dalam lapisan bawah supaya semua warna berakhir pada satu permukaan rata (benar, palsu atau kedalaman 0.2 hingga 5 mm) |
| `layerling_create_qr_code` | membuat kod QR daripada teks atau alamat web, seperti {{ui:shape.qrCode}} dalam pustaka bentuk - kod sahaja, timbul di atas plat atau terukir, dengan pembetulan ralat, lebar, tinggi, zon senyap dan sebagai lubang jika diminta; ia memberi amaran apabila modul menjadi di bawah 0.8 mm |
| `layerling_create_light_letters` | membuat bahagian untuk papan tanda berlampu, seperti {{ui:shape.lightLetters}} dalam pustaka bentuk - daripada teks dalam mana-mana fon, lukisan SVG atau garis luar jasad, dengan tinggi huruf, kedalaman, penutup, jalur LED, bukaan kabel, lubang gantungan dan palang atau plat; ia menyatakan huruf yang terlalu sempit untuk jalur LED dan setinggi mana huruf perlu dibuat supaya jalur itu muat, dan membuat semula papan tanda apabila ID-nya diberikan; dengan `form` "channel" ia membuat saluran terbuka untuk tiub LED dan menyenaraikan kepingan yang perlu dipotong |
| `layerling_create_tool_insert` | membuat dulang dengan lekuk yang dipadankan dengan alat, seperti {{ui:shape.toolInsert}} dalam pustaka bentuk - daripada foto alat di atas sehelai kertas (A4, Letter dan saiz lain, atau sudut kertas yang diberikan) atau daripada lukisan SVG, dengan ruang di sekeliling alat, kedalaman lekuk, lantai, lekuk jari, dan sebagai blok untuk kotak atau laci atau sebagai bekas Gridfinity |
| `layerling_create_sbc_board` | meletakkan papan SBC mengikut saiz sebenar, seperti {{ui:shape.sbcBoard}} dalam pustaka bentuk - 27 papan termasuk Raspberry Pi, Pico, Arduino, ESP32 dan BIGTREETECH Pi, bersama lubang dan penyambungnya, kelegaan di sekeliling penyambung tepi, kedudukannya serta sebagai lubang untuk memotong bekas |
| `layerling_create_fan` | meletakkan kipas mengikut saiz sebenar, seperti {{ui:shape.fan}} dalam pustaka bentuk - 16 penghembus jejarian dan kipas paksi (seperti penghembus 5015 atau kipas paksi 30 x 10); salur masuk, salur keluar dan lubang skrunya boleh memanjang keluar untuk menembusi dinding |
| `layerling_create_stepper_motor` | meletakkan motor pelangkah mengikut saiz sebenar, seperti {{ui:shape.stepperMotor}} dalam pustaka bentuk - NEMA 17 dengan badan sepanjang 20, 34, 40, 48 atau 60 mm; kolar pemusat, lubang skru dan penyambungnya boleh memanjang keluar untuk menembusi dinding |
| `layerling_create_linear_rail` | meletakkan rel linear mengikut saiz sebenar, seperti {{ui:shape.linearRail}} dalam pustaka bentuk - MGN9 atau MGN12, panjang 50 hingga 1500 mm; sebagai lubang ia memotong tempatnya dan lubang skrunya |
| `layerling_create_linear_carriage` | meletakkan gerabak bagi rel tersebut - MGN9C, MGN9H, MGN12C atau MGN12H; dengan `rail` ia duduk pada rel itu dan menggelongsor sepanjangnya |
| `layerling_create_folding_handle` | meletakkan pemegang bawa lipat, seperti {{ui:shape.foldingHandle}} dalam pustaka bentuk: dicetak terus di tempat bersama cuping dan pinnya, di atas permukaan atau terbenam dalam dulangnya sendiri |
| `layerling_create_french_cleat` | meletakkan penyangkut French cleat, seperti {{ui:shape.frenchCleat}} dalam pustaka bentuk: satu bilah untuk dinding, satu untuk barang, atau kedua-duanya, dengan cerun dan lubang skru benam |
| `layerling_create_energy_chain` | meletakkan rantai kabel, seperti {{ui:shape.energyChain}} dalam pustaka bentuk: mata rantainya dalam pilin dicetak sekeping, 10 × 15 atau 15 × 20, dengan kepingan hujung dan pintu jika mahu |
| `layerling_create_drawer_cabinet` | meletakkan kabinet laci, seperti {{ui:shape.drawerCabinet}} dalam pustaka bentuk: dinding rata yang disambung dan laci yang muat, atau semuanya siap dipasang untuk dilihat |
| `layerling_reference_image` | menambah imej rujukan daripada gambar, seperti yang dilakukan oleh {{ui:import.referenceImage}}, atau mengalih, memutar, menentukur (dua titik pada gambar dan jarak sebenarnya), memudarkan atau menguncinya - panduan yang tidak pernah dieksport atau dicetak; `trace` menukar bahagian gelap atau cerahnya menjadi jasad lakaran yang berdiri di atasnya; dengan `paint` ia mengecat gambar pada badan |
| `layerling_measure_section` | mengukur pada satah pemotongan antara dua titik yang melekap pada garis luar - ketebalan dinding, jurang, padanan |
| `layerling_show_overhangs` | menghidupkan atau mematikan lorekan juluran, menetapkan sudut dan melaporkan bagi setiap jasad luas kawasan yang memerlukan sokongan |
| `layerling_estimate_print` | menganggarkan isi padu, berat dan filamen bagi pilihan atau keseluruhan reka bentuk: untuk jasad pepejal, dan sebagai anggaran kasar dengan dinding dan pengisian seperti tetingkap eksport |
| `layerling_check_clearance` | menyemak sebelum mencetak bahagian mana yang bertindih, bersentuhan atau menghampiri kurang daripada jurang minimum (Semak kelegaan), termasuk bahagian berasingan bagi satu objek, dan berapa banyak ruang di sisi penutup yang tertutup |
| `layerling_fit_piece` | memotong tempat dua bahagian masuk antara satu sama lain daripada kedua-duanya, sebagai dua kepingan kecil untuk dicetak dahulu (Buat kepingan uji) |
| `layerling_printer_play` | membaca, menetapkan atau mengosongkan kelonggaran pencetak ({{ui:workspace.printerPlay}} dalam tetapan) dan meletakkan ujian padanan yang mengukurnya |
| `layerling_brick_fit_test` | {{ui:library.section.bricks}}: {{ui:workspace.fitTestMake}} |
| `layerling_pipe_test_rings` | {{ui:shape.pipeFitting}}: {{ui:pipeFitting.testRings}} |
| `layerling_check_print` | menyemak sebelum mencetak perkara yang mungkin bermasalah: dinding terlalu nipis untuk muncung, bahagian terapung, sentuhan kecil dengan plat, juluran dan jejaring terbuka (Semakan cetakan) |
| `layerling_check_layers` | memotong cetakan kepada lapisan dan menyenaraikan perkara yang mungkin bermasalah lapisan demi lapisan: juluran, tempat tanpa sokongan, jambatan, dinding nipis, pulau kecil, bahagian di dalam plat (Analisis cetakan) |
| `layerling_final_check` | langkah terakhir sebelum AI mengatakan reka bentuk sudah siap: menjalankan tiga semakan (kelegaan, cetakan, lapisan) pada setiap objek yang kelihatan, membandingkan ukuran yang diminta, dan menyenaraikan apa yang salah, apa yang perlu diputuskan dan apa yang tidak disemak |
| `layerling_split_bolt` | membelah skru atau rod berbebenang secara memanjang melalui paksinya dan membaringkan kedua-dua belah di atas permukaan potongannya untuk cetakan, secara pilihan dengan pin pemusat |
| `layerling_add_reference_points` | menandakan titik rujukan - di tengah, bucu atau pertengahan tepi objek, atau pada kedudukan tepat - tempat bentuk boleh melekap |
| `layerling_list_reference_points` | menyenaraikan titik rujukan bersama id dan kedudukannya |
| `layerling_remove_reference_points` | memadamkan titik rujukan mengikut id, atau kesemuanya |
| `layerling_add_guide_lines` | menambah garis panduan putus-putus selari dengan tepi muka atas (dengan ofset dalam mm) atau antara koordinat tepat |
| `layerling_list_guide_lines` | menyenaraikan garis panduan dengan id dan titik hujungnya |
| `layerling_remove_guide_lines` | memadam garis panduan mengikut id atau kesemuanya |
| `layerling_list_notes` | membaca nota pengguna bersama teksnya, jasad yang dipinkan kepadanya dan sama ada ia merupakan permintaan untuk AI |
| `layerling_wait_for_notes` | menunggu sehingga anda menanda {{ui:note.forAi}} pada nota, dan menyerahkan permintaan itu serta-merta |
| `layerling_add_note` | meletakkan nota pada model, dipinkan pada objek atau bebas di atas plat |
| `layerling_update_note` | mengubah nota atau menjawabnya; jawapan menutup permintaan itu |
| `layerling_remove_notes` | memadamkan nota mengikut id |
| `layerling_inspect_errors` | menunjukkan mesej terakhir dan ralat terakhir, serta mesej dan ralat bagi sesi tersebut |
| `layerling_wrap_around_cylinder` | membalut jasad yang terbaring rata, contohnya SVG atau teks, mengelilingi silinder, ke luar atau ke dalam sebagai ukiran; dengan `ids`, beberapa jasad dibalut bersama mengelilingi satu paksi |
| `layerling_take_rotation_as_zero` | mengambil kedudukan semasa bagi jejaring yang diputar sebagai sifar: jasad kekal di tempatnya, sudutnya ialah 0; kumpulan biasa dikumpulkan semula di tempat ia berada, bahagiannya mengekalkan ukurannya; dengan `point` dan `normal` bagi muka rata, menjajarkan bingkai ke muka itu tanpa menggerakkan badan (juga pada 0°) |
| `layerling_texture_surface` | mengenakan tekstur permukaan pada jasad: alur, gerutu (knurling), sarang lebah atau bonggol, untuk cengkaman atau rupa, dan menukar atau membuangnya kemudian |
| `layerling_simplify_mesh` | mengurangkan bilangan segi tiga bagi jejaring yang diimport, kepada bahagian dalam peratus atau kepada bilangan segi tiga |
| `layerling_make_exact` | menukar jejaring yang diimport menjadi jasad CAD tepat: satah, silinder, kon, sfera dan torus menjadi permukaan sebenar, supaya tepi membulat dengan bersih dan STEP membawanya |
| `layerling_save_custom_shape` | menyimpan jasad sebagai bentuk tersuai, pada pelayan atau dalam pelayar, untuk memasukkannya ke dalam reka bentuk lain |
| `layerling_new_design_from_selection` | mencipta reka bentuk baharu yang hanya mengandungi jasad terpilih (atau `ids`), sambil mengekalkan pandangan semasa; pilihan `remove: true` membuang jasad yang disalin daripada reka bentuk yang terbuka dalam satu langkah buat asal selepas disimpan |
| `layerling_list_custom_shapes` | menyenaraikan bentuk tersuai pada pelayan dan dalam pelayar |
| `layerling_insert_custom_shape` | memasukkan bentuk tersuai ke dalam reka bentuk yang terbuka, pada titik x/z jika anda mahu |
| `layerling_delete_custom_shape` | membuang bentuk tersuai; jasad yang telah dimasukkan kekal |
| `layerling_show_workplane` | menyembunyikan dan memaparkan plat bersama gridnya, contohnya untuk gambar bahagian bawah (paparan sahaja) |
| `layerling_focus_mode` | menghidupkan dan mematikan mod fokus: menyembunyikan baris tajuk dan pengaki untuk ruang yang lebih luas (bingkai editor sahaja) |
| `layerling_view_mode` | menghidupkan dan mematikan pratonton (bar dan panel hilang, satah kerja kekal) atau persembahan (model sahaja, skrin penuh); menyimpan satu pusingan sebagai video atau GIF bergerak; memberikan persembahan latar belakangnya sendiri; menunjukkan teks di sebelah model; menjarakkan bahagian dalam paparan terurai |
| `layerling_detail_level` | membaca atau menetapkan tahap perincian editor atau lakaran: berapa banyak panduan dilukis di sekeliling model (paparan sahaja) |
| `layerling_set_section_view` | memotong paparan secara terbuka sepanjang satah untuk melihat bahagian dalam (paparan sahaja, tiada apa yang dipotong sebenar) |
| `layerling_measurements` | memaparkan atau menyembunyikan ukuran pita ukur dan menyenaraikannya bersama panjangnya, menyembunyikan atau memaparkan saiz di sekeliling pilihan seperti [[Q]], dan menaip panjang untuk salah satunya, yang mengalihkan jasad di hujungnya seperti klik pada nombornya |
| `layerling_measure_angle` | mengukur sudut seperti jangka sudut: pada bucu tiga titik, antara dua permukaan rata atau garisan berbanding paksi, dan memaparkannya dalam paparan |
| `layerling_saved_view` | menyimpan paparan semasa di bawah kekunci 7, 8, 9 atau 0 dan kembali kepadanya, seperti Shift+kekunci dan kekunci tersebut (paparan sahaja); juga menetapkan paparan permulaan bagi reka bentuk baharu; dengan frame, mengezum supaya objek yang diberi, atau semua yang kelihatan, memenuhi paparan, seperti F |
| `layerling_build_plates` | menyenaraikan, menambah, menamakan, menyusun dan membuang plat binaan, mengalihkan objek ke atas plat dan menyusunnya di atas plat, seperti bar plat |
| `layerling_clear_history` | memadamkan setiap langkah buat asal buat selama-lamanya, seperti butang "Padam sejarah" dalam paparan Sejarah; memerlukan `confirm: true` |
| `layerling_delete_history_steps` | memadamkan keadaan tunggal dalam sejarah buat selama-lamanya, tidak sesekali keadaan semasa, seperti tong sampah di sebelah langkah dalam senarai paparan Sejarah; memerlukan `steps` dan `confirm: true` |
| `layerling_list_backups` | menyenaraikan sandaran automatik (Versi terdahulu) bagi reka bentuk yang terbuka, atau dengan `all: true` bagi setiap reka bentuk dalam pelayar ini |
| `layerling_open_backup` | membuka sandaran mengikut `id` tersebut sebagai reka bentuk baharu, tidak pernah terikat dengan fail asal |
| `layerling_set_history_view` | meninjau kembali keadaan projek yang terdahulu, seperti paparan Sejarah (reka bentuk sebenar kekal tidak disentuh; alat yang mengubah reka bentuk memulangkan ralat sehingga ia ditutup) |
| `layerling_restore_from_history` | membawa objek (juga bahagian dalam kumpulan) kembali daripada keadaan terdahulu ke dalam reka bentuk sebagai salinan, seperti Bawa ke dalam reka bentuk dalam paparan Sejarah - satu langkah yang boleh dibatalkan oleh buat asal |
| `layerling_export_section_svg` | mengembalikan garis luar pada satah pemotongan sebagai SVG pada skala 1:1, daripada jasad yang sama seperti eksport |
| `layerling_sketch_from_section` | membuat lakaran daripada garis luar pada satah pemotongan, terbaring di atas potongan itu: dibuka dalam editor untuk diubah, atau dibina serta-merta menjadi jasad dengan ketinggian yang diberikan |
| `layerling_sketch_from_face` | membuat lakaran daripada garis luar satu sisi rata objek, termasuk lubang, terbaring di atas sisi itu: dibuka dalam editor untuk diubah, atau dibina serta-merta menjadi jasad dengan ketinggian yang diberikan |
| `layerling_sketch_from_outline` | membuat lakaran daripada garis luar keseluruhan objek yang dilihat terus ke atas satah kerja semasa, terbaring di atasnya: dibuka dalam editor untuk diubah, atau dibina serta-merta menjadi jasad dengan ketinggian yang diberikan |
| `layerling_export_drawing` | membuat lukisan bengkel bagi eksport "2D": tiga paparan pada skala 1:1 di atas helaian ISO dengan saiz keseluruhan dan jadual gerek bulat, sebagai teks SVG atau PDF |
| `layerling_export_mesh` | menulis fail tetingkap eksport sebagai STL, 3MF, OBJ, STEP, SVG (pandangan atas, tapak, tepi kelihatan atau paparan semasa sebagai garisan) atau DXF untuk pemotongan laser, daripada jasad yang sama; ke laluan pada komputer ini, atau sebagai base64; fail sedia ada hanya diganti dengan `overwrite` |
| `layerling_save_project` | menyimpan keseluruhan reka bentuk boleh sunting sebagai fail .lyl pada laluan di komputer tempat pelayan MCP berjalan, tanpa dialog; fail sedia ada hanya diganti dengan `overwrite`, ia ditulis melalui fail sementara, dan sasaran Ctrl+S dalam editor kekal seperti sedia ada |
| `layerling_open_project` | membuka fail .lyl yang disimpan daripada laluan di komputer tempat pelayan MCP berjalan sebagai reka bentuk baharu, seperti apabila anda membuka fail itu sendiri; reka bentuk baharu tidak terikat pada fail tersebut, jadi perubahan ditulis semula dengan `layerling_save_project` ke laluan yang sama dengan `overwrite` |
| `layerling_list_attachments` | menyenaraikan fail yang dilampirkan pada reka bentuk (nama, jenis, saiz), seperti yang ditunjukkan oleh panel Lampiran |
| `layerling_get_attachment` | membaca satu fail lampiran, baitnya sebagai base64, seperti Muat turun dalam panel |
| `layerling_add_attachment` | melampirkan fail yang diberikan sebagai base64, dengan semakan panel; nama yang sudah dilampirkan hanya ditulis ganti dengan `replace` |
| `layerling_rename_attachment` | menukar nama fail yang dilampirkan; kandungannya kekal |
| `layerling_remove_attachment` | membuang fail yang dilampirkan buat selama-lamanya; memerlukan `confirm: true` |
| `layerling_set_workplane` | meletakkan satah kerja pada satu sisi jasad atau kembali ke plat tapak, dan menyembunyikan atau memaparkannya |
| `layerling_capture_image` | mengambil gambar paparan: hadapan, atas, sisi, menyerong dari bucu dan sebagainya |

Ini membolehkan AI menyemak hasilnya sendiri: ia mencipta sesuatu, mengambil gambar, melihat dan menambah baik.

## Satu contoh

Anda berkata: "Bina untuk saya sebuah kotak bulat berdiameter 60 mm, tinggi 40 mm dengan dinding 2.5 mm, terbuka di atas, bersama penutup rata bertulis 'Tea' dalam bentuk lengkok." AI mencipta silinder, mengeronggakan satu daripadanya, meletakkan teks melengkung di atas penutup dan mengambil gambar pada akhirnya untuk melihat sama ada ia muat.

> **Petua:** Berikan AI dimensi yang konkrit dan beritahu kegunaan bahagian tersebut ("pemegang untuk rod 12 mm, muat pada Bambu Lab A1"). Dengan itu, ia membuat keputusan yang lebih wajar. Dan perhatikan ia membina: anda boleh campur tangan sendiri pada bila-bila masa, kerana ia adalah editor yang sama.
