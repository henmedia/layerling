---
title: Yapay zeka ile modelleme (MCP)
summary: Antigravity, Claude veya Codex gibi bir yapay zeka asistanının açık düzenleyicinizdeki görünümde nasıl şekiller oluşturduğu, değiştirdiği, gruplandırdığı ve resimlerini çektiği.
---

layerling bir MCP sunucusu ile birlikte gelir. MCP, bir yapay zeka asistanının başka programlardaki araçları kullanabilmesini sağlayan bir standarttır. Bu sayede Antigravity, Claude veya Codex gibi bir yapay zeka istemcisi açık bir düzenleyici sekmesini görür ve içinde çalışır: şekiller oluşturur, boyutları değiştirir, gruplandırır, keser, kenarları yuvarlatır, sahneyi okur ve görünümün resimlerini çeker. Siz parçayı tarif edersiniz, yapay zeka modeli oluşturur; siz de izler ve istediğiniz an müdahale edebilirsiniz.

Yapay zeka istemcisi ile düzenleyici arasındaki köprü **yerel olarak bilgisayarınızda** çalışır. Ancak şunu unutmayın: Yapay zekanın okudukları, yani sahne ve görünüm resimleri, oradaki diğer tüm girdiler gibi yapay zeka istemcinizin sağlayıcısına gider.

> **Önemli:** MCP köprüsü, bilgisayarınızda kendinizin başlattığı geliştirme sunucusunda bulunur. layerling.com adresinde ve statik barındırmalı kurulumlarda kapalıdır. NAS üzerindeki Docker imajı gibi kendi barındırdığınız bir kopyada bir erişim belirteci ile açılabilir; aşağıdaki "NAS veya sunucu üzerindeki bir kopya" bölümüne bakın.

> **En kolay yol: Yapay zekanıza sorun.** Yapay zeka asistanınıza bu projenin adresini, `https://github.com/henmedia/layerling`, verin ve şunu yazın: "MCP sunucusu üzerinden layerling içinde seninle 3B modeller oluşturmak istiyorum. Lütfen bilgisayarımda her şeyi kur." Asistan layerling'i indirip kurar, kendisini MCP sunucusuna bağlar ve hazır olduğunda size haber verir. Bunun için Claude uygulamasının Code sekmesi, Claude Code, Codex, Antigravity veya Grok Build gibi bilgisayarınızda çalışabilen bir yapay zeka gerekir; tarayıcıdaki bir sohbet hiçbir şey kuramaz. İşe yaramazsa aşağıdaki adımları izleyin.

## Yeni başlayanlar için adım adım

Bunun için programlama hakkında hiçbir şey bilmenize gerek yoktur.

**Veya bunu Windows'ta Claude uygulamasıyla beş adımda kendiniz yapın:**

**1. layerling'i kurun.** Başlat menüsünü açın, `PowerShell` yazın ve Windows PowerShell'i açın. Bu satırı kopyalayın, pencereye sağ tıklayarak yapıştırın ve Enter tuşuna basın:

```powershell
irm https://raw.githubusercontent.com/henmedia/layerling/main/scripts/windows-quickstart.ps1 | iex
```

Bu komut layerling'in ihtiyaç duyduklarını kurar, layerling'i kullanıcı klasörünüzdeki `layerling` klasörüne (`C:\Users\<adınız>\layerling`) indirir ve tarayıcınızda açar. İlk seferde bu işlem birkaç dakika sürer.

![Satır yapıştırılmış halde Windows PowerShell. Enter tuşuna basın, işlem başlar.](still:ai-quickstart-powershell)

**2. layerling'i çalışır durumda tutun.** PowerShell penceresi açık kaldığı sürece layerling çalışır ve yapay zeka yalnızca layerling çalışırken model oluşturabilir. Bir sonraki seferde bunun yerine masaüstünüzdeki "Start layerling" kısayoluna çift tıklayın.

**3. Claude uygulamasını kurun.** Windows için Claude uygulamasını kurun ve oturum açın. Bir sonraki adımda kullanılan Code sekmesi ücretli Claude planlarının bir parçasıdır.

**4. Code sekmesinde layerling klasörünü açın.** Claude uygulamasında üst kısımdan Code sekmesine geçin ve çalışılacak klasör olarak kullanıcı klasörünüzdeki `layerling` klasörünü seçin. layerling, Claude'un araçlarını bulması için gereken her şeyi zaten içinde getirir. Claude bu klasörün "layerling" MCP sunucusunu kullanıp kullanamayacağını sorarsa izin verin.

**5. Claude'a ne oluşturacağını söyleyin.** Örneğin: "layerling araçlarını kullanarak bana 60 mm çapında, 40 mm yüksekliğinde ve 2,5 mm duvar kalınlığında yuvarlak bir kutu oluştur." Açık bir düzenleyici yoksa Claude tarayıcınızda bir tane açar, kutuyu orada adım adım oluşturur ve çalışmasını kontrol etmek için resimler çeker. Siz izlersiniz ve istediğiniz zaman herhangi bir şeyi kendiniz değiştirebilirsiniz.

**Mac'te** süreç şu değişikliklerle aynı şekilde ilerler. 1. adımda Terminal uygulamasını açın (Cmd+Space tuşlarına basın, `Terminal` yazın ve Enter tuşuna basın), şu satırı yapıştırın ve Enter tuşuna basın:

```bash
curl -fsSL https://raw.githubusercontent.com/henmedia/layerling/main/scripts/mac-quickstart.sh | sh
```

Git veya Node.js eksikse neyin kurulması gerektiğini size söyler (macOS bir pencerede Git kurulumunu sunar, Node.js ise nodejs.org adresinden yükleyici olarak indirilir); ardından aynı satırı tekrar çalıştırın. 2. adımda masaüstünüzdeki kısayolun adı da "Start layerling" olur. 3. adımda Mac için Claude uygulamasını kurun.

> **İpucu:** Bir şey çalışmazsa Claude'a ne gördüğünüzü söyleyin. Hatayı okuyabilir ve genellikle kendisi düzeltir. Düzenleyicide hiçbir şey olmuyorsa önce layerling'in hâlâ çalışıp çalışmadığını kontrol edin (2. adım).

## Kurulum

Önce bu bölümün başındaki en kolay yolu deneyin: yapay zekanıza projenin adresini verin ve her şeyi onun kurmasını sağlayın. Aşağıdaki adımlar bunu elle yapmak veya ilk yöntem işe yaramadığında kullanmak içindir.

1. layerling'i [GitHub](https://github.com/henmedia/layerling) üzerinden edinin ve proje klasöründe `npm run dev` ile başlatın. Node.js kurulu olmalıdır. Windows'ta README içindeki hızlı başlangıç satırı bunu halleder.
2. Bir düzenleyici sekmesi açın; örneğin `http://127.0.0.1:3000/?editor=1`. Bunu yapay zekaya da bırakabilirsiniz: açık bir düzenleyici olmadığında, düzenleyiciye ihtiyaç duyan ilk araç tarayıcınızı bir düzenleyiciyle başlatır ve bağlanmasını bekler. Bu, kendi bilgisayarınızdaki layerling için geçerlidir; bir NAS veya sunucu üzerindeki kopyada düzenleyiciyi sizin açmanız gerekir. Bunu kapatmak için MCP sunucusunda `LAYERLING_MCP_OPEN_EDITOR=0` ayarını yapın.
3. Yapay zeka istemcinizi MCP sunucusuna bağlayın. İstemci bunu kendisi `node scripts/layerling-mcp-server.mjs` komutuyla başlatır.

### Claude Code

Kurulacak bir şey yoktur: proje, sunucuyu kaydeden bir `.mcp.json` dosyasını ve `.claude/skills/layerling-mcp-skill` altındaki beceriyi beraberinde getirir. Claude Code içinde layerling klasörünü açın ve örneğin şunu isteyin: "Açık düzenleyicilerimi listelemek ve sahneyi incelemek için layerling MCP araçlarını kullan."

### Claude Desktop

Claude Desktop proje dosyalarını okumaz. Sunucuyu kendi yapılandırmasına ekleyin. Şablon olarak projedeki `docs/mcp/claude-desktop-config.example.json` dosyasını kullanın ve betik yolunu bilgisayarınızdaki mutlak yolla değiştirin. Ardından Claude Desktop'ı yeniden başlatın.

### Codex

`docs/skills/layerling-mcp-skill` içindeki beceriyi Codex beceriler klasörünüze kopyalayın, `docs/mcp/codex-config.example.toml` dosyasını kullanarak sunucuyu Codex yapılandırmanıza ekleyin ve Codex'i yeniden başlatın.

### Antigravity

Google Antigravity (uygulama ve komut satırında `agy`), proje klasöründe `.agents/skills/layerling-mcp-skill` altındaki beceriyi kendiliğinden bulur. Bilgisayarınızdaki betiğin mutlak yoluyla `docs/mcp/antigravity-config.example.json` dosyasını şablon olarak kullanarak sunucuyu Antigravity'nin genel yapılandırması `~/.gemini/config/mcp_config.json` dosyasına (uygulamada Customizations › Installed › MCP Servers altında) ekleyin; Antigravity proje klasöründen sunucu dosyası okumaz. Ardından yeni bir konuşma başlatın; araçlar görünmezse Antigravity'yi yeniden başlatın. Gemini CLI Haziran 2026'dan beri kişisel Google hesapları için artık çalışmamaktadır; yerini Antigravity almıştır.

### Grok Build

xAI'nin komut satırı aracı Grok Build (`grok`) da projenin `.mcp.json` dosyasını okur: aracı layerling klasöründe başlattığınızda sunucu hazırdır. Başka herhangi bir yerde, bilgisayarınızdaki mutlak yolu kullanarak `grok mcp add layerling -- node /path/to/layerling/scripts/layerling-mcp-server.mjs` komutuyla ekleyin. Web sitesindeki, uygulamasındaki veya X'teki Grok sohbeti bilgisayarınızda bir şey başlatamadığı için bunu yapamaz. Grok Build'i henüz kendimiz denemedik.

Her istemci için ayrıntılı talimatlar [GitHub'daki README](https://github.com/henmedia/layerling/blob/main/README.md#layerling-mcp-skill) içinde yer almaktadır.

## NAS veya sunucu üzerindeki bir kopya

Kendi barındırdığınız bir kopya, bir yapay zeka istemcisinin açık düzenleyicilerini ağ üzerinden yönetmesine izin verebilir. Köprüyü yönetebilen herkes açık tasarımları okuyup değiştirebileceği için bu özellik varsayılan olarak kapalıdır. Sunucuda `LAYERLING_MCP_REMOTE` değerini `true`, `LAYERLING_MCP_TOKEN` değerini ise en az 16 karakterlik bir gizli anahtar olarak ayarlayın (Docker imajı için compose dosyasının `environment:` bölümünde; yeniden derleme gerekmez). Bu kopyanın bir düzenleyici sekmesini açıp açık tutun ve MCP istemcisine adresi ve aynı belirteci verin: `LAYERLING_URL=http://nas:3000` ve `LAYERLING_MCP_TOKEN=<belirteç>`.

Yalnızca belirtece sahip bir istemci düzenleyicileri listeleyebilir veya yönetebilir. Düzenleyici sayfaları belirteç gerektirmez, ancak yalnızca kendi ağınızın kullanabileceği bir adres veya ad altında (bir IP adresi, noktasız bir ad veya `.local`, `.lan`, `.home`, `.internal`, `.localdomain`, `.home.arpa` ya da `.localhost` ile biten bir ad) geçerli sayılır; ters vekil sunucu arkasındaki gerçek bir alan adı `LAYERLING_MCP_ALLOWED_HOSTS` içine yazılır. Bunu güvendiğiniz bir ağda, bunun dışındaysa HTTPS üzerinden kullanın. Ayrıntılar README'de yer almaktadır.

## Yapay zekânın yapabilecekleri

Yapay zekâ, düzenleyicideki kendi kullanımınızla aynı yol üzerinden sizinle aynı işlevlerle çalışır. Yeni layerling işlevleri doğrudan kendi MCP eylemine kavuşur. Araçlar:

| Araç | Ne yapar |
| --- | --- |
| `layerling_list_editors` | açık düzenleyici sekmelerini listeler |
| `layerling_rename_project` | proje adının yanındaki kalem simgesinin yaptığı gibi projeye bir ad verir |
| `layerling_open_editor` | varsayılan tarayıcınızda yeni bir düzenleyici sekmesi açar ve bağlanana kadar bekler (yalnızca kendi bilgisayarınızda) |
| `layerling_read_scene` | sahneyi, seçimi, birimleri ve tüm nesnelerin tam boyutlarını okur |
| `layerling_list_objects` | tüm nesneleri boyutları, konumu, döndürmesi ve kimliğiyle birlikte listeler |
| `layerling_select_objects` | nesneleri seçer |
| `layerling_hide_others` | seçili veya belirtilen nesneler dışındaki her şeyi tek bir geri alma adımında gizler |
| `layerling_delete_objects` | nesneleri siler |
| `layerling_move_object` | bir nesneyi nesne listesinde başka bir yere taşır |
| `layerling_shape_settings` | bir veya daha fazla şekil türünün ayarlarını birimleri ve sınırlarıyla birlikte verir; yapay zekâ, ayarlamadan önce bunlara bakar |
| `layerling_create_shape` | bir şekil oluşturur: kutu, silindir, metin (kavisli dahil), vida dişi, dişli, eskiz gövdesi ve diğer tüm şekiller – `wheelCompanion` ile lastik, ona uyan jantla birlikte gelir; jant da lastiğiyle. |
| `layerling_import_file` | içe aktarma penceresinin yaptığı gibi bir dosyayı içe aktarır; renkli bir OBJ veya 3MF dosyasını renk başına bir gövde, birden fazla nesne içeren bir 3MF dosyasını ise nesne başına bir gövde olarak alır; ancak bütün renkleriyle birlikte kapalı olan bir gövdeyi tek boyalı gövde olarak alır |
| `layerling_add_font` | bir TrueType, OpenType veya WOFF dosyasından metinler için kendi yazı tipinizi ekler; tarayıcıda kalır, tasarım yalnızca A'dan Z'ye, a'dan z'ye ve kullandığı diğer harfleri saklar |
| `layerling_list_fonts` | yerleşik yazı tiplerini ve kendi eklediğiniz yazı tiplerini kimlik ve adlarıyla listeler |
| `layerling_import_mesh` | tasarıma bir üçgen ağ getirir |
| `layerling_update_object` | boyutları, konumu, rengi, adı, katı veya delik durumunu ve metnin harf kenarı dahil şekli oluşturan diğer her şeyi değiştirir; nesne listesindeki klasör |
| `layerling_align_objects` | nesneleri birbirine göre hizalar |
| `layerling_scale_objects` | nesneleri birlikte veya her birini kendi yerinde yüzdeyle ya da 1:87 gibi bir model ölçeğine göre ölçekler |
| `layerling_lay_flat` | bir nesneyi bir yüzeyi tabla üzerine gelecek şekilde düz yatırır |
| `layerling_place_on_face` | C tuşu gibi, nesneleri eğimli olanlar dahil başka bir nesnenin yüzeyine yerleştirir |
| `layerling_perforate_face` | düz bir yüzeye veya bir silindirin, borunun ya da deliğin duvarı boyunca bir delik deseni açar; delikler gövdeyle gruplanmış delikler olarak kalır |
| `layerling_thread_insert` | deliğin yanındaki duvar kalınlığının ve arkasındaki derinliğin yeterli olduğunu kontrol ettikten sonra, düz bir yüzeyde veya bir silindirin ya da borunun dış duvarında ısıyla yerleştirilen dişli burç (M2'den M8'e, 1/4-20 veya kendi ölçünüz) için delik açar; delik gövdeyle gruplanmış bir delik olarak kalır; `spots` bir kerede birkaç tane yapar: sıra halinde, daire üzerinde, kenar boyunca, köşelerde veya bir duvarın çevresinde ve aynısını başka bir tarafta da |
| `layerling_magnet_pocket` | aynı kontrolün ardından düz bir yüzeyde veya bir silindirin ya da borunun dış duvarında yuvarlak bir mıknatıs için (2 × 1 ila 12 × 3 mm veya kendi ölçünüz) altında daha dar bir yapıştırıcı haznesi olan bir yuva açar ve o yüzeyle buluşan parçada da karşısına aynı yuvayı oluşturur; her biri kendi parçasıyla gruplanmış bir delik olarak kalır; `spots` dişli burçta olduğu gibi bir kerede birkaç tane yapar |
| `layerling_drilling_jig` | bir yüzey için basılı bir delme şablonu yapar: yerleştirdiğiniz noktalarda veya yüzeydeki yuvarlak deliklerin yerinde kılavuz delikler; M2'den M8'e, inç ve ahşap vidaları ya da kendi matkap ucunuz için; yerini bulduran dayamalar, pim veya bilezik ve istenirse çelik burçlar için yer; yuvarlak duvarda eyer veya kovan biçiminde. Gövde değişmez |
| `layerling_sweep_sketch` | bir nokta yolu boyunca dikdörtgen veya yuvarlak bir kesiti tek bir hassas gövde olarak süpürür; kapalı bir yol halka oluşturur |
| `layerling_push_face` | düz bir yüzeyi dışarı iter veya içine bir yuva oyar ya da tek bir gövdenin birden fazla yüzeyini aynı anda (`targetFaces`) kenardan iç pay ve köşe yarıçapıyla işler; yeni parça gövdeyle gruplanmış bir eskiz gövdesi veya `separate` ile kendi başına serbest bir gövde olur |
| `layerling_paint` | çok renkli baskı için bir gövdenin kısımlarını kendi renkleriyle boyar (Boyama): bir yüzeyi keskin kenarlarına kadar doldurur, yuvarlak bir yama, bir yol boyunca fırça darbesi, belirli bir yükseklikte yatay şerit, düz bir görünümde çizilen bir kement uygular veya küçük dağınık boşlukları doldurur; siler, temizler; gövdeyle birlikte kaydedilir ve 3MF dosyasına boyanmış yüzeyler olarak yazılır; bir rengi her yerde başka bir renkle değiştirir; renkler arasındaki sınırları yumuşatır ve bir darbeyi gövdenin diğer tarafına da aynalar |
| `layerling_support_rib` | bir kenarı üzerine eğik basılan bir parçanın alt yüzeyinin altına, bir katman yüksekliğinde köprülerle ince bir destek nervürü yerleştirir (Destek nervürü) |
| `layerling_stencil_bridges` | içinden metin kesilmiş bir plakanın düşecek kısımlarını, plakayla gruplanmış ve ayarlanan genişlik ve yükseklikte köprülerle tutar (Şablon köprüleri) |
| `layerling_mate_faces` | bir nesnenin yüzeyini başka bir nesnenin yüzeyine yüz yüze veya aynı hizada getirir, iki yuvarlak yüzeyi tek bir eksene oturtur ya da bir noktayı (veya en fazla üç nokta çiftini) hedef noktalara taşır |
| `layerling_open_group` | parçalarının tek tek değiştirilebilmesi için bir grubu, ayrıca açık bir grubun içindeki bir grubu açar |
| `layerling_close_group` | grubu tekrar kapatır ("Bitti") veya iptal eder |
| `layerling_add_to_group` | serbest nesneleri grubu açmadan bir grubun içine koyar |
| `layerling_take_out_of_group` | bir parçayı grubu açmadan bir gruptan çıkarır |
| `layerling_group_objects` | nesneleri gruplar |
| `layerling_ungroup_objects` | grupları çözer |
| `layerling_boolean_cut` | katıları deliklerle keser |
| `layerling_intersect_objects` | yalnızca nesnelerin ortak olan kısımlarını korur (Kesişim) |
| `layerling_hull_objects` | nesneleri sanki vakumlu ambalajla sarılmış gibi tek bir dışbükey gövde içinde sarar (Dış zarf) |
| `layerling_blend_objects` | nesnelerin yuvarlatılmış bir dolguyla yumuşakça birbirine geçmesini sağlar (Kaynaştır) |
| `layerling_make_adapter` | iki gövde arasında adaptör oluşturur: birinin ucundan diğerinin ucuna yeni bir gövde, dolu ya da geçişli (Adaptör) |
| `layerling_cookie_cutter` | nesnelerden bir kurabiye kalıbı yapar: kesici kenarlı bir duvar ve aynalanmış dış hat etrafında bir kenarlık (Kurabiye kalıbı); veya ayrı damga plakası ve saplı açık bir kalıp (`stamp: true`) |
| `layerling_flexi_joints` | düz bir gövdeyi yanlara doğru sallanan veya yukarı aşağı katlanan, yerinde basılan eklemlere sahip parçalara böler (Esnek eklemler) |
| `layerling_jigsaw_puzzle` | dış hattı nasıl olursa olsun düz bir gövdeyi, boyaları ve kabartma kısımlarıyla birlikte yapboz parçalarına böler; istenirse tepsi ve arka yüzde numaralar ekler (Yapboz) |
| `layerling_make_lid` | üstü açık bir gövde için seçtiğiniz geçme payı ve isterseniz mıknatıslarla içe oturan, üste geçen veya düz bir kapak yapar (Kapak) |
| `layerling_make_mold` | bir ana modelden kalıp veya zımba yapar: içine döküm yapmak için iki parçalı kalıp (ayrıca dört parçalı, birleşim yerinden dökülen, fitil delikli), silikon döküm kutusu, kabuğuyla birlikte silikon cilt kalıbı, bir kap için maça kalıbı, bir kalıbın yarılarını dökmek için iki kalıp kasası, dökmek için basılmış kasalarıyla parçalı alçı döküm çamuru kalıbı, açık kalıp veya sac için damga ve matris; neyin karıştırılacağıyla yanıt verir (Kalıp ve zımba) |
| `layerling_bar_between_points` | iki nokta arasında bir çubuk oluşturur: çapı ve her noktanın ötesine uzandığı uzunluk verilen bir silindir (Ölçüm boyunca çubuk) |
| `layerling_make_cable_channel` | bir gövdenin içinden girişten çıkışa doğru yumuşak kıvrımlarla yolunu kendisi bularak kablo için yuvarlak bir kanal geçirir (Kablo kanalı) |
| `layerling_loft_sketches` | 2 ila 12 eskiz gövdesini bir geçişte birleştirir, hattan hatta düz ya da hepsinden pürüzsüz (Eskizleri loft et) |
| `layerling_separate_parts` | bir şekli ayrı parçalarına, bir eskiz gövdesini ise dış hat başına bir gövdeye ayırır |
| `layerling_split_objects` | katıları veya delikleri bir düzlemle ikiye böler |
| `layerling_list_edges` | bir nesnenin gerçek CAD kenarlarını listeler |
| `layerling_apply_edge_treatment` | seçilen kenarlara pah kırar veya yuvarlatma uygular |
| `layerling_change_edge_treatment` | gövdede zaten var olan bir pah veya yuvarlatmaya başka bir ölçü verir; daha yenileri yeniden uygulanır |
| `layerling_add_moulding` | seçilen kenarlar boyunca ayrı bir gövde olarak korniş, süpürgelik veya çerçeve döşer |
| `layerling_hollow_object` | bir gövdenin içini eşit duvar kalınlığıyla boşaltır |
| `layerling_cut_out` | birbirine uyması için bir veya daha fazla katıyı diğerinden kesip çıkarır: parçalar yerinde kalır (`partId` veya `partIds`), boşluk payı kadar büyütülmüş kopyaları diğer gövdeden çıkarılır; `keepBoth` (tek parça için) ile parça bir kesme şekli olur ve gövde yerinde iki parçaya kesilir; `removeLoose` içi boş kesicinin içinde kalan serbest parçaları da kaldırır |
| `layerling_punch` | x, y veya z boyunca görülen bir katının dış hattını başka bir nesnenin içinden boydan boya veya `depth` mm derinliğinde keser; zımba yerinde kalır ve ona değmesi gerekmez; boydan boya delmelerde `removeLoose` içi boş dış çizgideki serbest çekirdekleri kaldırır |
| `layerling_break_bricks` | ayrı tuğlalı bir duvarı başka bir gövdenin örttüğü yerden yıkıp harabeye çevirir |
| `layerling_offset_object` | sıkı geçmenin boşluk payını oluşturur: bir katıyı büyütür veya küçültür ya da büyütülmüş kopyayı delik olarak ekler veya yalnızca yan yüzeyleri kaydırır |
| `layerling_list_faces` | hassas bir gövdenin yüzeylerini listeler |
| `layerling_delete_faces` | yüzeyleri siler ve oluşan boşluğu kapatır |
| `layerling_array_objects` | sıra, ızgara veya daire düzeninde çoğaltır |
| `layerling_bundle_objects` | nesneleri Ctrl+B gibi paketler: birlikte hareket ederler, renklerini ve türlerini korurlar ve dışa aktarmada ayrı ayrı çıkarlar |
| `layerling_layer_text` | çok renkli baskı için bir metni katman yığınına (harfler, daha geniş kenarlıklar, deliksiz bir plaka) dönüştürür veya anahtarlık deliği, katman başına köşeler ve yuvarlatılmış ya da pahlı harf kenarıyla bir yığını yeniden oluşturur; bir ad listesiyle her ad için bir etiket yapar; `flush` tüm renklerin tek bir düz yüzeyde bitmesi için katmanları en alttakinin içine gömer (true, false veya 0,2 ile 5 mm arası bir derinlik) |
| `layerling_text_block` | bir metin bloğu oluşturur: bir metin, her biri kendi başına bir metin olarak bir üsttekinin altında yer alan, sola, ortaya veya sağa hizalanmış, aynı boyutta veya daha küçük birden fazla satırın ilk satırı olur |
| `layerling_layer_icon` | çok renkli baskı için bir SVG simgesini (dosyanın metni veya yükseltilmiş bir eskiz gövdesi) katmanlı bir simge etiketine - simge, daha geniş kenarlıklar, deliksiz bir plaka - dönüştürür veya yeni bir genişlik ya da katmanlarla yeniden oluşturur; bir sayı verildiğinde tablayı kopyalarla doldurur; `flush` tüm renklerin tek bir düz yüzeyde bitmesi için katmanları en alttakinin içine gömer (true, false veya 0,2 ile 5 mm arası bir derinlik) |
| `layerling_create_qr_code` | şekil kitaplığındaki {{ui:shape.qrCode}} gibi bir metinden veya web adresinden QR kodu oluşturur - tek başına kod, bir plaka üzerinde kabartma veya oyma olarak; hata düzeltme, genişlik, yükseklik, sessiz bölge ve istenirse delik olarak ayarlanabilir; bir modül 0,8 mm'nin altına düştüğünde uyarır |
| `layerling_create_light_letters` | şekil kitaplığındaki {{ui:shape.lightLetters}} gibi ışıklı bir tabelanın parçalarını yapar - herhangi bir yazı tipindeki metinden, bir SVG çiziminden ya da bir gövdenin dış hattından; harf yüksekliği, derinlik, kapak, LED şerit, kablo açıklıkları, asma delikleri ve çıta ya da plaka ile; hangi harflerin şerit için fazla dar olduğunu ve şeridin hangi yükseklikten itibaren sığdığını söyler, kimliği (id) verilen bir tabelayı yeniden oluşturur; `form` "channel" ile bunun yerine LED hortum için açık kanallar yapar ve kesilecek parçaları listeler |
| `layerling_create_tool_insert` | şekil kitaplığındaki {{ui:shape.toolInsert}} gibi, aletlere uyan yuvaları olan bir tepsi yapar - aletlerin bir kâğıt üzerindeki fotoğrafından (A4, Letter ve başka boyutlar ya da verilen kâğıt köşeleri) veya bir SVG çiziminden; aletlerin çevresindeki boşluk, yuva derinliği, taban, parmak oyukları ile, bir kutu ya da çekmece için blok veya Gridfinity kutusu olarak |
| `layerling_create_sbc_board` | şekil kitaplığındaki {{ui:shape.sbcBoard}} gibi gerçek boyutunda bir SBC kartı yerleştirir - Raspberry Pi, Pico, Arduino, ESP32 ve BIGTREETECH Pi dahil 27 kart; delikleri ve konnektörleri, kenar konnektörlerinin etrafındaki boşluk payı, konumu ve bir kasayı kesmek için delik olarak kullanımıyla birlikte |
| `layerling_create_fan` | şekil kitaplığındaki {{ui:shape.fan}} gibi gerçek boyutunda bir fan yerleştirir - 16 radyal üfleyici ve eksenel fan (5015 salyangoz fan veya 30 x 10 eksenel fan gibi); girişi, çıkışı ve vida delikleri bir duvarı kesip geçecek şekilde dışarı uzanabilir |
| `layerling_create_stepper_motor` | şekil kitaplığındaki {{ui:shape.stepperMotor}} gibi gerçek boyutunda bir step motor yerleştirir - 20, 34, 40, 48 veya 60 mm uzunluğunda gövdeli NEMA 17; merkezleme çıkıntısı, vida delikleri ve konektörü bir duvarı kesip geçecek şekilde dışarı uzanabilir |
| `layerling_create_linear_rail` | gerçek boyutlu bir lineer ray yerleştirir, şekil kitaplığındaki {{ui:shape.linearRail}} gibi - MGN9 veya MGN12, 50 ile 1500 mm arası uzunlukta; delik olarak yuvasını ve vida deliklerini açar |
| `layerling_create_linear_carriage` | böyle bir rayın arabasını yerleştirir - MGN9C, MGN9H, MGN12C veya MGN12H; `rail` ile o rayın üzerinde durur ve boyunca kayar |
| `layerling_create_folding_handle` | şekil kitaplığındaki {{ui:shape.foldingHandle}} gibi katlanır bir taşıma kulpu yerleştirir: kulakçıkları ve pimleriyle yerinde basılır, bir yüzeyin üzerinde veya kendi tepsisine gömülü olarak |
| `layerling_create_french_cleat` | şekil kitaplığındaki {{ui:shape.frenchCleat}} gibi bir French cleat yerleştirir: duvar için bir çıta, nesne için bir çıta ya da ikisi birden, eğimli kenar ve havşalı vida delikleriyle |
| `layerling_create_energy_chain` | şekil kitaplığındaki {{ui:shape.energyChain}} gibi bir kablo zinciri yerleştirir: baklalar spiral halinde tek parça basılır, 10 × 15 ya da 15 × 20, istenirse uç parçalar ve kapaklarla |
| `layerling_create_drawer_cabinet` | şekil kitaplığındaki {{ui:shape.drawerCabinet}} gibi bir çekmeceli dolap yerleştirir: birbirine geçen düz duvarlar ve uyan bir çekmece ya da bakmak için hepsi birleştirilmiş |
| `layerling_reference_image` | {{ui:import.referenceImage}} aracının yaptığı gibi bir resimden referans görseli ekler ya da bir görseli taşır, döndürür, kalibre eder (resmin iki noktası ve gerçek mesafeleri), soldurur veya kilitler - hiçbir zaman dışa aktarılmayan veya basılmayan bir kılavuzdur; `trace` koyu veya açık renkli kısmını üzerinde duran bir eskiz gövdesine dönüştürür; `paint` ile görseli gövdelere boyar |
| `layerling_measure_section` | kesme düzlemi üzerinde dış hatta yapışan iki nokta arasında ölçüm yapar - duvar kalınlığı, aralıklar, geçme payları |
| `layerling_show_overhangs` | çıkıntı taramasını açar veya kapatır, açıyı ayarlar ve her gövde için destek gerektirecek alanı raporlar |
| `layerling_estimate_print` | seçim veya tüm tasarım için hacim, ağırlık ve filament tahmini yapar: katı bir gövde için ve dışa aktarma penceresindeki gibi duvarlar ve dolguyla yaklaşık bir tahmin olarak |
| `layerling_check_clearance` | baskıdan önce hangi parçaların üst üste bindiğini, birbirine değdiğini veya minimum bir aralıktan daha fazla yaklaştığını kontrol eder (Boşluk kontrolü), tek bir nesnenin ayrı parçalarını da dahil eder, ayrıca kapalı bir kapağın yanında ne kadar yer olduğunu da ölçer |
| `layerling_fit_piece` | iki parçadan birbirine girdikleri yeri, önce basılacak iki küçük parça olarak keser (Deneme parçası yap) |
| `layerling_printer_play` | yazıcının boşluk payını (ayarlarda {{ui:workspace.printerPlay}}) okur, ayarlar veya temizler ve bunu ölçen geçme testini yerleştirir |
| `layerling_brick_fit_test` | {{ui:library.section.bricks}}: {{ui:workspace.fitTestMake}} |
| `layerling_pipe_test_rings` | {{ui:shape.pipeFitting}}: {{ui:pipeFitting.testRings}} |
| `layerling_check_print` | baskıdan önce nelerin ters gideceğini kontrol eder: nozul için çok ince duvarlar, havada asılı parçalar, tablayla küçük temas alanı, çıkıntılar ve açık ağlar (Baskı kontrolü) |
| `layerling_check_layers` | baskıyı katmanlara böler ve katman katman nelerin ters gideceğini listeler: çıkıntılar, desteksiz yerler, köprüler, ince duvarlar, küçük adacıklar, tablanın içine giren parça (Baskı analizi) |
| `layerling_final_check` | yapay zekâ bir tasarıma bitti demeden önceki son adım: üç kontrolü (boşluk, baskı, katmanlar) görünen her nesnede çalıştırır, istenen ölçüleri karşılaştırır ve neyin yanlış olduğunu, neye karar verilmesi gerektiğini ve neyin kontrol edilmediğini listeler |
| `layerling_split_bolt` | bir vidayı veya dişli çubuğu ekseni boyunca uzunlamasına ikiye böler ve baskı için her iki yarıyı kesim yüzeyleri üzerine yatırır, isteğe bağlı olarak merkezleme pimleriyle birlikte |
| `layerling_add_reference_points` | nesnelerin merkezine, köşelerine, kenar ortalarına veya tam konumlara şekillerin yapışacağı referans noktaları işaretler |
| `layerling_list_reference_points` | referans noktalarını kimlikleri ve konumlarıyla listeler |
| `layerling_remove_reference_points` | referans noktalarını kimliğe göre veya tümünü siler |
| `layerling_add_guide_lines` | üst yüz kenarlarına paralel (mm uzaklıkla) veya tam koordinatlar arasında kesikli kılavuz çizgiler ekler |
| `layerling_list_guide_lines` | kılavuz çizgileri kimlikleri ve uç noktalarıyla listeler |
| `layerling_remove_guide_lines` | kılavuz çizgileri kimliğe göre veya tümünü birden siler |
| `layerling_list_notes` | kullanıcının notlarını metinleriyle, her birinin sabitlendiği gövdeyle ve yapay zekâya yönelik bir istek olup olmadığıyla birlikte okur |
| `layerling_wait_for_notes` | bir notta {{ui:note.forAi}} kutusunu işaretleyene kadar bekler ve isteği hemen iletir |
| `layerling_add_note` | modele, bir nesneye sabitlenmiş veya tabla üzerinde serbest bir not ekler |
| `layerling_update_note` | bir notu değiştirir veya yanıtlar; yanıt verildiğinde istek kapanır |
| `layerling_remove_notes` | notları kimliğe göre siler |
| `layerling_inspect_errors` | son mesajı ve son hatayı, ayrıca oturumun mesajlarını ve hatalarını gösterir |
| `layerling_wrap_around_cylinder` | örneğin bir SVG veya metin gibi düz yatan bir gövdeyi bir silindirin etrafına dışa doğru veya oyma olarak içe doğru sarar; `ids` ile birden fazla gövdeyi birlikte tek bir eksenin etrafına sarar |
| `layerling_take_rotation_as_zero` | döndürülmüş bir ağın mevcut konumunu sıfır olarak kabul eder: gövde olduğu yerde kalır, açıları 0 olur; düz bir grup durduğu yerde yeniden gruplanır, parçaları ölçülerini korur; düz bir yüzeyin `point` ve `normal` değerleriyle bunun yerine gövdeyi hareket ettirmeden çerçeveyi o yüzeye hizalar (0° iken de) |
| `layerling_texture_surface` | bir gövdenin üzerine kavrama veya görünüm için bir yüzey dokusu uygular: oluklar, tırtıklama, bal peteği veya kabartmalar ve bunları daha sonra değiştirir veya kaldırır |
| `layerling_simplify_mesh` | içe aktarılan bir ağın üçgen sayısını yüzde oranına veya belirli bir üçgen sayısına düşürür |
| `layerling_make_exact` | içe aktarılan bir ağı hassas bir CAD gövdesine dönüştürür: düzlemler, silindirler, koniler, küreler ve toruslar gerçek yüzeyler haline gelir, böylece kenarlar temizce yuvarlatılır ve STEP dosyası bunları taşır |
| `layerling_save_custom_shape` | gövdeleri diğer tasarımlara eklemek üzere sunucuda veya tarayıcıda özel şekil olarak saklar |
| `layerling_new_design_from_selection` | yalnızca seçili gövdelerle (veya `ids`) geçerli görünümü koruyarak yeni bir tasarım oluşturur; isteğe bağlı `remove: true` kaydettikten sonra kopyalanan gövdeleri tek bir geri alma adımında açık tasarımdan kaldırır |
| `layerling_list_custom_shapes` | sunucudaki ve tarayıcıdaki özel şekilleri listeler |
| `layerling_insert_custom_shape` | açık tasarıma, isterseniz belirli bir x/z konumuna bir özel şekil ekler |
| `layerling_delete_custom_shape` | bir özel şekli kaldırır; eklenmiş gövdeler kalır |
| `layerling_show_workplane` | örneğin alt tarafın görüntüsünü almak için ızgarasıyla birlikte tablayı gizler ve gösterir (yalnızca görünüm) |
| `layerling_focus_mode` | odak modunu açar ve kapatır: daha fazla alan için başlık satırını ve alt bilgiyi gizler (yalnızca düzenleyicinin çerçevesi) |
| `layerling_view_mode` | önizlemeyi (çubuklar ve paneller gizlenir, çalışma düzlemi kalır) veya sunumu (yalnızca model, tam ekran) açar ve kapatır; bir turu video veya hareketli GIF olarak kaydeder; sunuma kendi arka planını verir; modelin yanında bir metin gösterir; parçaları patlatılmış görünümde birbirinden ayırır |
| `layerling_detail_level` | düzenleyicinin veya eskizin ayrıntı düzeyini okur veya ayarlar: modelin etrafında ne kadar yardımcı öğe çizileceğini belirler (yalnızca görünüm) |
| `layerling_set_section_view` | içine bakmak için görünümü bir düzlem boyunca kesip açar (yalnızca görünüm, hiçbir şey kesilmez) |
| `layerling_measurements` | şerit metrenin ölçümlerini gösterir veya gizler ve uzunluklarıyla listeler, [[Q]] gibi seçimin etrafındaki boyutları gizler veya gösterir ve bunlardan biri için bir uzunluk girer; bu da sonundaki gövdeyi sayısına tıklanmış gibi taşır |
| `layerling_measure_angle` | açıölçer gibi bir açıyı ölçer: üç noktanın köşesinde, iki düz yüzey arasında veya bir çizginin eksenlere göre, ve bunu görünümde gösterir |
| `layerling_saved_view` | mevcut görünümü 7, 8, 9 veya 0 tuşuna kaydeder ve Shift+tuş ve ilgili tuş gibi ona geri döner (yalnızca görünüm); ayrıca yeni tasarımların başlangıç görünümünü ayarlar; frame ile verilen nesneler veya görünen tüm nesneler görünümü dolduracak şekilde yakınlaştırır, F gibi |
| `layerling_build_plates` | baskı tablalarını listeler, ekler, adlandırır, sıralar ve kaldırır; tabla çubuğu gibi nesneleri bir tablaya taşır ve tablalar üzerine yerleştirir |
| `layerling_clear_history` | Geçmiş görünümündeki "Geçmişi sil" düğmesi gibi her geri alma adımını kalıcı olarak siler; `confirm: true` gerektirir |
| `layerling_delete_history_steps` | Geçmiş görünümü listesindeki bir adımın yanındaki çöp kutusu gibi geçmişin tekil durumlarını kalıcı olarak siler, ancak geçerli olanı asla silmez; `steps` ve `confirm: true` gerektirir |
| `layerling_list_backups` | açık tasarımın otomatik yedeklerini (Önceki sürümler) veya `all: true` ile bu tarayıcıdaki her tasarımın yedeklerini listeler |
| `layerling_open_backup` | bir yedeği `id` değerine göre, hiçbir zaman orijinal dosyaya bağlı olmayan yeni bir tasarım olarak açar |
| `layerling_set_history_view` | Geçmiş görünümü gibi projenin daha önceki bir durumuna bakar (gerçek tasarım dokunulmadan kalır; değişiklik yapan araçlar kapatılana kadar hata döndürür) |
| `layerling_restore_from_history` | Geçmiş görünümündeki Tasarıma getir gibi nesneleri (grupların içindeki parçalar dahil) daha önceki bir durumdan tasarıma kopya olarak geri getirir - geri almanın geri aldığı tek bir adım |
| `layerling_export_section_svg` | bir kesme düzlemi üzerindeki dış hatları dışa aktarmadaki aynı gövdelerden 1:1 ölçekli bir SVG olarak döndürür |
| `layerling_sketch_from_section` | bir kesme düzlemi üzerindeki dış hatlardan kesimin üzerinde yatan bir eskiz oluşturur: değiştirmek için düzenleyicide açılır veya hemen belirli bir yükseklikte bir gövdeye dönüştürülür |
| `layerling_sketch_from_face` | bir nesnenin tek bir düz yanının dış hattından, delikler dahil, o yan üzerinde yatan bir eskiz oluşturur: değiştirmek için düzenleyicide açılır veya hemen belirli bir yükseklikte bir gövdeye dönüştürülür |
| `layerling_sketch_from_outline` | mevcut çalışma düzlemine doğrudan bakıldığında tüm nesnelerin dış hattından, çalışma düzlemi üzerinde yatan bir eskiz oluşturur: değiştirmek için düzenleyicide açılır veya hemen belirli bir yükseklikte bir gövdeye dönüştürülür |
| `layerling_export_drawing` | "2B" dışa aktarmanın atölye teknik çizimini oluşturur: genel ölçüler ve yuvarlak deliklerin tablosuyla bir ISO sayfasında 1:1 ölçekli üç görünüm, SVG metni veya PDF olarak |
| `layerling_export_mesh` | dışa aktarma penceresinin dosyasını aynı gövdelerden STL, 3MF, OBJ, STEP, SVG (üst görünüm, taban izi, görünür kenarlar veya çizgi olarak geçerli görünüm) veya lazer kesim için DXF olarak yazar; bu bilgisayardaki bir yola veya base64 olarak; mevcut bir dosya yalnızca `overwrite` ile değiştirilir |
| `layerling_save_project` | tüm düzenlenebilir tasarımı MCP sunucusunun çalıştığı bilgisayardaki bir yola iletişim kutusu olmadan .lyl dosyası olarak kaydeder; mevcut bir dosya yalnızca `overwrite` ile değiştirilir, geçici bir dosya üzerinden yazılır ve düzenleyicideki Ctrl+S hedefi olduğu gibi kalır |
| `layerling_open_project` | MCP sunucusunun çalıştığı bilgisayardaki bir yoldan kaydedilmiş bir .lyl dosyasını, dosyayı kendiniz açtığınızdaki gibi yeni bir tasarım olarak açar; yeni tasarım dosyaya bağlı değildir, bu nedenle değişiklikler `overwrite` ile aynı yola `layerling_save_project` kullanılarak geri yazılır |
| `layerling_list_attachments` | Ekler panelinin gösterdiği gibi tasarıma eklenmiş dosyaları (ad, tür, boyut) listeler |
| `layerling_get_attachment` | paneldeki İndir seçeneğinin yaptığı gibi ekli bir dosyayı okur, baytlarını base64 olarak verir |
| `layerling_add_attachment` | panelin kontrolleriyle base64 olarak verilen bir dosyayı ekler; halihazırda ekli bir ad yalnızca `replace` ile üzerine yazılır |
| `layerling_rename_attachment` | ekli bir dosyaya başka bir ad verir; içeriği kalır |
| `layerling_remove_attachment` | ekli bir dosyayı kalıcı olarak kaldırır; `confirm: true` gerektirir |
| `layerling_set_workplane` | çalışma düzlemini bir gövdenin bir yanına veya tekrar taban plakasına koyar ve onu gizler veya gösterir |
| `layerling_capture_image` | görünümün görüntüsünü alır: önden, üstten, yandan, bir köşeden çapraz ve daha fazlası |

Bu, yapay zekânın kendisini kontrol etmesini sağlar: bir şey oluşturur, görüntüsünü alır, bakar ve geliştirir.

## Bir örnek

Siz şöyle dersiniz: "Bana 60 mm çapında, 40 mm yüksekliğinde, 2,5 mm duvar kalınlığına sahip, üstü açık yuvarlak bir kutu ve üzerinde yay şeklinde 'Çay' yazılı düz bir kapak yap." Yapay zekâ silindirleri oluşturur, birinin içini boşaltır, kavisli metni kapağın üzerine yerleştirir ve uyup uymadığını görmek için sonunda görüntüler alır.

> **İpucu:** Yapay zekâya somut ölçüler verin ve parçanın ne işe yaradığını söyleyin ("12 mm'lik bir çubuk için tutucu, Bambu Lab A1 ile uyumlu"). O zaman daha mantıklı kararlar verir. Ve oluşturmasını izleyin: aynı düzenleyici olduğu için istediğiniz zaman kendiniz müdahale edebilirsiniz.
