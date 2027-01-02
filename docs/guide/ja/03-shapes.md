---
title: シェイプを置いて調整する
summary: シェイプライブラリ、数字やハンドルでのサイズ決め、色、回転、テーパー、ねじれの使い方です。
---

layerling でのパーツ作りは、どれもシェイプから始まります。そこからいろいろなものを組み立てます。シェイプどうしを組み合わせたり、たがいに切り抜いたり、まとめて新しいシェイプにしたりできます。

## シェイプを追加する

リボンの{{ui:editor.addShape}}をクリックします。シェイプライブラリが開きます。

![シェイプライブラリ。それぞれの小さな画像は、シェイプの本物の形から描かれています。](shot:shape-menu)

ライブラリは、{{ui:library.section.basic}}から{{ui:library.section.bricksAdapter}}までいくつかのグループに分かれた 1 つの一覧で、それぞれにシェイプの数が書かれています。グループの名前をクリックするとたたむことができ、どこをたたんだかはブラウザーが覚えておきます。最初はすべて開いた状態です。いちばん上の{{ui:library.recent}}には、最近置いた 4 つのシェイプが入っています。検索らんでは、シェイプの名前だけでなく別の呼び方でも探せます（英語やドイツ語でも探せます）。たとえば「USB」と打つと{{ui:shape.port}}が見つかります。入力しているあいだは、見つかったグループだけが表示されます。検索らんを空にもどすと、たたんであったグループももとの状態にもどります。いちばん上の{{ui:myShapes.title}}は、そこにシェイプを保存するまでは 1 行だけの表示です。検索らんの下にある{{ui:library.foldAll}}を押すとすべてのグループが一度にたたまれ、ボタンは{{ui:library.openAll}}に変わります。{{ui:library.chooseSections}}では、ライブラリに表示するグループにチェックを入れて選べるので、使わないグループは表示しないでおけます。表示しないグループも検索の対象には残るため、そのシェイプはこれまでどおり見つけやすく、いちばん下の行には非表示のグループがいくつあるかが書かれていて、そこから選択をもとにもどせます。 お気に入りに登録した形状は {{ui:library.recent}} のすぐ後ろの {{ui:library.favorites}} にも表示されます。{{ui:myShapes.title}}、{{ui:library.recent}}、{{ui:library.favorites}} も折りたたんだり {{ui:library.chooseSections}} で非表示にしたりでき、{{ui:myShapes.title}} を手動で折りたたむとボタン行も隠れます。 すべてのシェイプをメモ欄つきで印刷できる一覧は、[すべてのシェイプ一覧](#all-shapes-at-a-glance) にあります。

ライブラリはシェイプを 1 つ選ぶたびに閉じます。タイトルバーをドラッグすると動かせるので、たとえばプロパティパネルの上など、置きたい場所のじゃまにならないところへよけられます。タイトルバーをダブルクリックするとボタンの下にもどり、最後に置いた場所はブラウザーが覚えておきます。タイトルバーのピンを押しておくと、いくつものシェイプを続けて置くあいだもライブラリが開いたままになります。左・右・下の端と下の 2 つの角をドラッグすると、画面におさまる範囲で好きな幅と高さに大きさを変えられます。大きさもブラウザーに保存され、端をダブルクリックするともとにもどります。幅をせまくすると、名前がかくれて絵だけになり、シェイプにポインターを合わせたときだけ名前が出ます。

シェイプを 1 つ選んでみましょう。シェイプがマウスポインターについてきて、クリックした場所に置かれます。ほかのボディの上へ動かすと、かたむいた面でもポインターの下の面にぴたりと寝かせて置かれます（Tinkercad の Cruise と同じ動きです）。何もないプレートの上なら作業平面に置かれます。[[Esc]] で置くのをやめられます。メジャー、角定規、メモ、{{ui:camera.placeWorkplane}}、{{ui:editor.tool.layFlat}}、エッジを加工するツールなど、クリックを待っているツールがあるときは、シェイプを選んだときにそのツールがオフになり、クリックでシェイプを置けるようになります。逆に、そうしたツールをオンにすると、持っていたシェイプは下ろされます。クリックで置くのではなく、最初からプレートの真ん中にシェイプを出したい場合は、設定でオフにできます（{{ui:workspace.controls}}のところにある{{ui:workspace.cruise}}スイッチです）。

面の上では、角やエッジと同じように、ポインターが面の真ん中に近づくとそこにスナップします。[[Alt]]を押しながらクリックすると好きな場所に置けます。ライブラリから面の上へ直接ドラッグしたときは、いつも面の真ん中に置かれます（[[Alt]]を押しながらなら、離した場所に置かれます）。穴の中心にも同じようにスナップします。

ライブラリにあるシェイプは次のとおりです。

- **{{ui:library.section.basic}}：** {{ui:shape.box}}、{{ui:shape.roundedBox}}、{{ui:shape.cylinder}}、{{ui:shape.shapedCylinder}}、{{ui:shape.slot}}、{{ui:shape.ellipse}}、{{ui:shape.polygon}}（3〜24 辺）、{{ui:shape.wedge}}、{{ui:shape.cove}}、{{ui:shape.profileBar}}、{{ui:shape.roof}}、{{ui:shape.sphere}}、{{ui:shape.cone}}、{{ui:shape.curvedCone}}（側面がトランペットのように内側へそったり、ドームのように外側へふくらんだりします。{{ui:prop.curvedConeTop}}と{{ui:prop.curvedConeBend}}で形を決められ、ほかの正確なボディと同じように中空にしたりフィレットを付けたりできます）、{{ui:shape.pyramid}}（3〜24 辺なので、三角錐も作れます）、{{ui:shape.trapezohedron}}（3〜24面、2倍の数の平らな凧形面を持ちます。既定の5は十面体サイコロになり、3面で高さを幅の約1.0607倍にすると頂点で立つ立方体になります。{{ui:prop.trapezohedronTopFlat}} と {{ui:prop.trapezohedronBottomFlat}} で片方または両方の先端を平らに切り落とし、ダイヤや宝石の形にできます）、{{ui:shape.gemstone}}, {{ui:shape.roundRoof}}、{{ui:shape.halfSphere}}、{{ui:shape.paraboloid}}（丸い先端に向かって細くなるドームで、高さが中心軸からのきょりの 2 乗に合わせて下がります）、{{ui:shape.head}}（顔、バイザー、目の穴のない、なめらかな頭または兜の素体で、コスプレ用のヘルメットやマネキンを作るのに使えます。{{ui:prop.headCrown}}、{{ui:prop.headJaw}}、{{ui:prop.headNeck}}、{{ui:prop.headTop}}で、卵形から釣り鐘形、まっすぐな筒までに変えられ、長さは好きなだけにでき、ほかの正確なボディと同じく、中空にしたり、オフセットしたり、切り抜きに使ったりできます）、{{ui:shape.egg}}（中身の詰まった卵、または {{ui:prop.eggParts}} でお菓子を入れられる中空の2つの半分。ねじ、差し込み、はめ込みで閉じ、すぐ印刷できるように横に並びます。{{ui:prop.eggWidest}}、{{ui:prop.eggBase}}、{{ui:prop.eggHole}} で形をさらに調整できます。{{ui:eggParts.crack}} と {{ui:eggParts.broken}} ではギザギザのひびが入り、一周する溝または2つの殻になります）、{{ui:shape.torus}}、{{ui:shape.sector}}、{{ui:shape.arrow}}。
- **{{ui:library.section.vessels}}：** 四角から丸へなど、1 つの輪郭から別の輪郭へつなぐ{{ui:shape.loft}}、{{ui:shape.tube}}、あいだを曲げながら最大 12 本のまっすぐなパイプをつなぐ{{ui:shape.bentTube}}、{{ui:shape.vase}}、{{ui:vase.purposePot}}、{{ui:prop.vaseLamp}}。
- **{{ui:library.section.holes}}：** ねじの頭用の{{ui:shape.counterbore}}と{{ui:shape.countersink}}、横向きの穴用の{{ui:shape.teardrop}}、USB・HDMI・DisplayPort・RJ45 コネクター用の{{ui:shape.port}}。{{ui:threadInsert.title}}と{{ui:magnetPocket.title}}は、選んだボディに直接穴を切り抜きます（デザインの中にドラッグして置くものではありません）。{{ui:shape.keyhole}} を使うと、部品を壁の釘やねじに掛けられます。{{ui:drillJig.title}}は何も切り抜きません。木や金属に同じ穴をあけられるように、ドリルを導く板をボディの横に作ります。
- **{{ui:library.section.connections}}：** {{ui:shape.thread}}（全ねじ棒、ねじ、ナット、めねじ穴）、皿ねじの下に敷く{{ui:shape.washer}} (ISO 7089), {{ui:shape.finishingWasher}}、{{ui:shape.turningKnob}}（市販のボルト・ナット・インサート・シャフト用のスター／ウイング／ポインター／フルート型）、組み立てたまま一度に印刷できる{{ui:shape.hinge}}、{{ui:shape.foldingHandle}}（平らに折りたためる持ち手で、そのまま印刷できます）、{{ui:shape.dovetail}}、{{ui:shape.pipeClamp}}。くわしくは[ねじ、歯車、その他の部品](chapter:threads-and-mechanics)を見てください。
- **{{ui:library.section.enclosure}}：** ヒートセットインサートやタッピンねじ用の{{ui:shape.screwBoss}}、受け側とセットの{{ui:shape.snapFit}}、{{ui:shape.latch}}、{{ui:shape.rib}}や三角リブ。くわしくは[ねじ、歯車、その他の部品](chapter:threads-and-mechanics)を見てください。
- **{{ui:library.section.mechanics}}：** {{ui:shape.spring}}、{{ui:shape.gear}}、{{ui:shape.wormGearSet}}、{{ui:shape.hirth}}、{{ui:shape.pulley}}、{{ui:shape.ropePulley}}、持ち手用の{{ui:shape.knurl}}、{{ui:shape.bearing}}。
- **{{ui:library.section.machineParts}}：** {{ui:shape.stepperMotor}}は、マウントやケースをまわりに作るための実寸のNEMA 17モーターです。{{ui:shape.linearRail}}は、キャリッジ付きの実寸のMGN9またはMGN12レールです。
- **{{ui:library.section.systems}}：** {{ui:shape.gridfinity}}のビンとベースプレート、{{ui:shape.toolInsert}}、ケースを作るための実寸のシングルボードコンピューター{{ui:shape.sbcBoard}}、ねじ穴や風の通り道を壁に貫通させられるシロッコファンや軸流ファンの{{ui:shape.fan}}、{{ui:shape.vesaPlate75}}、{{ui:shape.energyChain}}、{{ui:shape.drawerCabinet}}、ビー玉転がし用の{{ui:shape.marbleTrack}}。
- **{{ui:library.section.wallSystem}}：** 5 × 15 mm の穴が 40 mm 間隔で並ぶ有孔ボード用の{{ui:shape.skadis}}、{{ui:shape.skadisBin}}、{{ui:shape.skadisCup}}、{{ui:shape.skadisBoard}}、さらに{{ui:shape.skadisRail}}、{{ui:shape.skadisRailPeg}}、{{ui:shape.skadisOpenGrid}}、{{ui:shape.skadisOpenGridSnap}}、{{ui:shape.skadisOpenGridConnector}}、{{ui:shape.skadisTClip}}、{{ui:shape.skadisTClipSeat}}、{{ui:shape.skadisJoiner}}、{{ui:shape.skadisEdgeJoiner}}、{{ui:shape.skadisSnapPeg}}、そしてどんな壁にも使える{{ui:shape.frenchCleat}}と{{ui:shape.shelfConnector}}。くわしくは[ねじ、歯車、その他の部品](chapter:threads-and-mechanics)を見てください。
- **{{ui:library.section.lettering}}：** 円弧や自分の曲線にそわせることもできる{{ui:shape.text}}、{{ui:shape.braille}}、{{ui:shape.nameTag}}、{{ui:shape.iconTag}}、{{ui:shape.qrCode}}、{{ui:shape.tubeHolder}}、そして光る看板のパーツを作る{{ui:shape.lightLetters}}。くわしくは[テキスト](chapter:text)を見てください。
- **{{ui:library.section.decorative}}：** {{ui:shape.star}}、{{ui:shape.heart}}、{{ui:shape.crescent}}、ステンシルやスタンプ用の模様入りプレート{{ui:shape.patties}}、{{ui:shape.pictureFrame}}。{{ui:shape.lithophane}}は光を透かすと写真が浮かび上がる板で、{{ui:shape.lithophaneStand}}はそれを立てておく台です。
- **{{ui:library.section.helpers}}：** {{ui:shape.ruler}}。測るためだけの道具で、エクスポートしたファイルには入りません。
- **{{ui:library.section.architecture}}：** {{ui:shape.archPart}}（窓、ドア、屋根、看板用の 9 つのスタイル）、{{ui:shape.houseRoof}}、{{ui:shape.corrugatedSheet}}、{{ui:shape.windowFrame}}、{{ui:shape.cagedLadder}}、{{ui:shape.latticeTower}}、{{ui:shape.entryStairs}}、{{ui:shape.gratingPlatform}}。
- **{{ui:library.section.bricks}}：** 一般的なポッチ間隔のはめ込みブロックを、あらゆるサイズで： {{ui:brick.entry.plate}}、{{ui:brick.entry.tile}}、{{ui:brick.entry.jumper}}、{{ui:brick.entry.corner}}、{{ui:brick.entry.baseplate}}、{{ui:shape.brick}}、スロープ、{{ui:brick.entry.ridge}}、{{ui:brick.entry.round}}、{{ui:brick.entry.cone}}、{{ui:brick.entry.arch}}、{{ui:brick.entry.steps}}、{{ui:brick.entry.gutter}}、{{ui:brick.type.figure}}、{{ui:brick.type.movingFigure}}、{{ui:brick.entry.pinHole}}、大型ブロックとミニブロック。

三角形を作るには 2 つの方法があります。辺が 3 つの{{ui:shape.polygon}}は二等辺三角形（Tinkercad の「屋根」にあたります）で、{{ui:shape.wedge}}は直角三角形です。どちらも本物の三角柱です。三角形の穴をあけたいときは、シェイプをコピーして少し小さくし、「穴」にしてから{{ui:editor.tool.centerOnWorkplane}}か{{ui:editor.tool.align}}で位置を合わせます。{{ui:editor.tool.align}}は辺が 3 つの{{ui:shape.polygon}}をバウンディングボックスではなく幾何学的な中心にそろえますが、{{ui:editor.tool.centerOnWorkplane}}と{{ui:shape.wedge}}はバウンディングボックス（シェイプをぴったり囲むいちばん小さい四角い箱）を基準にするので、正方形を半分に切った形でも 1 つの正方形として計算されます。コマンド検索（[[Ctrl]]+[[K]]）では、「triangle」と打つと両方見つかり、「roof」と打つと多角形が見つかります。くさびのプロパティには、プレートに対する坂の角度を示す{{ui:prop.wedgeAngle}}もあります。角度を入力すると幅はそのままで高さが変わるので、面の作業平面を決まった角度にかたむけて置きたいときに便利です。

{{ui:shape.cove}}は内側の角に入れる細長いパーツです。2 つの平らな面が壁にあたり、そのあいだの面がくぼんでいます。{{ui:prop.width}}と{{ui:prop.height}}が同じとき、くぼみは四分円になって両方の壁へなめらかにつながります（内側の角を丸くしたときと同じ形です）。{{ui:prop.coveRadius}}を変えると、くぼみを浅くできます。そのままではくぼみの両はしがうすく消えてしまうので、{{ui:prop.coveLand}}で 2 つのうすいはしを四角く切り落とせます。そうすると印刷しやすくなり、フィレットを付けるエッジもできます。{{ui:shape.wedge}}と同じように長さ方向に寝かせて置かれ、正確なボディなので、面取り、フィレット、STEP エクスポートが使えます。

ライブラリにある{{ui:shape.roof}}は、その 3 辺の多角形を最初から屋根のように平らな面を下にして（角が上を向くように）置いたものです。上のハンドルで底辺をプレートにつけたまま三角形の高さを変えられ、下のハンドルで幅と長さを変えられます。辺の数は 3 つのままなので、別の辺の数にしたいときは{{ui:shape.polygon}}を使ってください。

{{ui:shape.pyramid}}で{{ui:prop.sides}}を変えると、{{ui:prop.length}}と{{ui:prop.width}}も合わせて変わるため、辺の長さが等しい底面は等しいまま保たれます。3 辺で幅 20 mm なら、三角形の各辺は 20 mm です。頂点（または上面）は底面の中心の真上に来ます。以前のデザインにある辺の数が奇数の角錐は、{{ui:prop.sides}}を一度変えるまで元の形のままです。

{{ui:shape.slot}}は、たとえば 2 つのプーリーをつなぐベルトのカバーのように、片方のはしだけをもう片方よりせまくできます。{{ui:inspector.properties}}で{{ui:prop.slotSmallEnd}}を設定すると、大きいほうのはしはカプセルと同じ幅のまま、2 つの半円のあいだをまっすぐな辺でつなぎます。{{ui:prop.slotCentreDistance}}は 2 つの半円の中心どうしのきょり、つまり 2 つのプーリーがどれくらいはなれているかです。小さいほうのはしを変えても中心どうしのきょりは変わらず、カプセル全体の長さが伸びたり縮んだりします。はしが細くなったカプセルも正確なボディのままなので、フィレットや STEP エクスポートが使えます。

{{ui:shape.sector}}は円板を時計の針のように 12 時の位置から時計回りに、{{ui:prop.sectorAngle}}（1〜360°）で切り取った形です。{{ui:prop.innerDiameter}}を設定するとリングや弧のパーツになり（0 のときは中身のつまった扇形です）、{{ui:prop.sectorEndRadius}}で両はしを最大で半円まで丸められます。これを使うと、モニターアームなど回してからねじで止めるパーツ用の曲がった長穴が作れます。{{ui:prop.sectorRound}}をオフにすると、円は設定した{{ui:prop.sides}}（3〜64、12 時の位置に角）の多角形になり、たとえば六角形の一切れが作れます。直径と高さは円柱と同じように設定します。外枠はもとの円全体のままなので、シェイプは円の真ん中を中心に回転します。

{{ui:shape.cylinder}}も同じように切り取れます。{{ui:prop.cylinderAngle}}を 360° より小さくすると、12 時の位置から時計回りに、ケーキの一切れのような形が残ります。そのとき、側面の数など一切れには効かない設定は隠れます。切り取った形も正確なソリッドのままです。

{{ui:prop.boxFrame}}をオンにすると、{{ui:shape.box}}が一度でオープンフレームになり、12 本の辺に沿った棒だけが残ります。{{ui:prop.boxFrameX}}、{{ui:prop.boxFrameY}}、{{ui:prop.boxFrameZ}}で開口の大きさを決め、開口は 3 方向すべてに貫通します。幅・長さ・高さから開口を引いた残りが棒になり、最初は 2 mm の太さです。傾斜・幅の絞り・テーパーをかけた直方体はフレームにできないため、そのときスイッチはグレーになります。フレームも正確なソリッドのままなので、フィレットや STEP に使えます。 開口を 0 にすると、その開口を使う切り抜きはなくなります。{{ui:prop.boxFrameZ}}を 0 にすると角パイプになります。 {{ui:shape.roundedBox}}もフレームにできます。角の丸みはフレームの縦の外側の辺を、上下の丸みは上面と底面のまわりの外側の辺を丸め、どの開口も少なくともその分だけ側面・上面・底面から離れます。角の点のほかに、前面の点で上の辺の丸みを決めます。ふつうの{{ui:shape.box}}は最初に引くと{{ui:shape.roundedBox}}になります。ふつうの{{ui:shape.box}}のプロパティでは、{{ui:prop.cornerFillet}}と{{ui:prop.topBottomFillet}}で、2 つの点と同じことを数値で行えます。 3 つの開口すべての角、6 面すべてが同時に丸まります。{{ui:prop.boxFrameInnerLinked}}がオンのあいだは外側の角と同じに、オフにすると{{ui:prop.boxFrameInnerRadius}}で別に丸められ、各開口は最大で狭い辺の半分までです。 {{ui:prop.boxFrameInnerEach}}をオンにすると、開口ごとに上下・前後・左右の専用スライダーが出ます。角パイプ、つまり{{ui:prop.boxFrameZ}}が 0 で角が丸いとき、{{ui:prop.boxFrameEven}}は壁を角でも側面と同じ厚さに保ち、壁を{{ui:prop.cornerFillet}}より薄くできます。オフにすると、それより薄くはなりません。

{{ui:shape.polygon}}には、{{ui:shape.roundedBox}}と同じように、{{ui:prop.sides}}の下に{{ui:prop.cornerFillet}}スライダーがあり、モデル上にもドラッグできる点があります。辺がいくつあっても、1 つの半径ですべての角が丸くなります。大きさはミリメートルで決まるので、縦や横に引き伸ばした多角形でも角は丸いままです。いちばん大きい値はとなりの丸めどうしが出会うところまでで、0 にするとふつうの多角形になります。

{{ui:prop.polygonFlat}}をオンにすると、多角形を辺半分だけ回して、角ではなく平らな辺が正面を向くようにします。長さと幅は多角形を囲む枠で測ります。たとえば八角形は、ふつう 4 つの角が枠に接するので、どちらも角から角までの長さになりますが、このスイッチをオンにすると 4 つの平らな辺が枠に接するので、どちらも平らな辺から平らな辺までの長さ（スパナで測るときの幅）になります。六角形では、平らな辺が左右ではなく前後に来ます。スイッチを切り替えてもボディそのものの形は変わらず、2 つの数字だけがそれに合わせて変わります。

## すべてのシェイプ一覧

ライブラリのすべてのシェイプをセクションごとに、画像と名前つきでまとめました。一覧の上にあるボタンを押すと、この一覧だけを印刷したり PDF として保存したりできます。印刷すると各シェイプの下にメモ用の線が入ります。

すべての図形の全設定、その範囲と働きは[図形カタログ（PDF）](https://layerling.com/downloads/layerling-shapes-ja.pdf)にもまとめてあります。

{{shape-sheet}}

**{{ui:library.section.basic}}**

| 形状 | 用途 |
| --- | --- |
| {{ui:shape.box}} | 壁、プレート、ケースなどに使える直方体ブロックです。{{ui:prop.boxFrame}}をオンにすると12本のフレーム枠になり、{{ui:prop.cornerFillet}}で角を丸められます。 |
| {{ui:shape.roundedBox}} | 側面・上面・底面の角があらかじめ丸められた直方体です。{{ui:prop.cornerFillet}}と{{ui:prop.topBottomFillet}}で丸みを調整したり、{{ui:prop.boxFrame}}で丸みのある枠にしたりできます。 |
| {{ui:shape.cylinder}} | 丸い柱、円板、ピンなどに使える円柱です。{{ui:prop.cylinderAngle}}を360°より小さくすると、ケーキを切ったような扇形の欠けが作れます。 |
| {{ui:shape.shapedCylinder}} | 上面と底面が外側に膨らんだり内側にへこんだりして、ドーム・ボウル・レンズの形になる円柱です。{{ui:prop.shapedOpening}}を設定するとリング状になります。 |
| {{ui:shape.slot}} | 両端が半円になった長円バーや長穴で、ベルトカバーなどにも便利です。{{ui:prop.slotSmallEnd}}で{{ui:prop.slotCentreDistance}}を保ったまま片側を細くできます。 |
| {{ui:shape.ellipse}} | 縦と横の長さを別々に設定できる、楕円形の柱やプレートです。 |
| {{ui:shape.polygon}} | 三角形から六角ナット用の穴、多角形の柱まで作れる3〜24角形の正多角柱です。{{ui:prop.polygonFlat}}をオンにすると平らな面が正面を向きます。 |
| {{ui:shape.wedge}} | スロープ、補強材、角度付きマウントに使える直角三角形のブロックです。{{ui:prop.wedgeAngle}}を入力すると、同じ幅のまま高さが自動で調整されます。 |
| {{ui:shape.cove}} | 2つの壁が接する内角をなめらかに丸める、内側がカーブした細長いパーツです。{{ui:prop.coveLand}}を設定すると薄いフチが角張ってきれいに印刷できます。 |
| {{ui:shape.profileBar}} | I・T・U・C・Z・L型、DINレール、スロット付きアルミフレーム風、溝インサートなどの断面を持つ棒材です。断面は{{ui:prop.profileBarType}}で選びます。 |
| {{ui:shape.sphere}} | ノブ、ボールジョイント、丸いキャップなどに使える完全な球体です。 |
| {{ui:shape.cone}} | じょうご、脚、ノズルなどに使える先端が尖った、または平らな円錐です。{{ui:prop.topRadius}}を0にすると尖り、数値を上げると上面が平らになります。 |
| {{ui:shape.curvedCone}} | 側面がラッパのように内側へ反ったり、ドームのように外側へ膨らんだりする円錐です。曲がり具合は{{ui:prop.curvedConeBend}}で調整します。 |
| {{ui:shape.pyramid}} | 3〜24角形の角錐で、{{ui:prop.sides}}を変えても底面は正多角形のまま保たれます。{{ui:prop.topWidth}}を0より大きくすると先端が平らになります。 |
| {{ui:shape.trapezohedron}} | ひし形の面が3〜24対並ぶ宝石やサイコロ向けの立体で、初期状態は10面ダイスです。{{ui:prop.trapezohedronTopFlat}}と{{ui:prop.trapezohedronBottomFlat}}で上下の先端を平らにできます。 |
| {{ui:shape.gemstone}} | ラウンド、エメラルド、プリンセス、ペア、マーキーズ、カボションカットの飾り石です。{{ui:prop.gemFlatBack}}をオンにすると底面が平らになり、接着しやすく印刷しやすくなります。 |
| {{ui:shape.roof}} | 底面が水平に置かれた切妻屋根のブロックです。上部のハンドルをドラッグすると、底面をプレートに接地させたまま棟の高さを変えられます。 |
| {{ui:shape.roundRoof}} | 平らな面を下にして置かれた半円柱で、アーチ、トンネル、丸いフタなどに使えます。 |
| {{ui:shape.halfSphere}} | 平らな底面の上に載るドーム形状で、機器の脚、ボタン、丸いキャップに向いています。 |
| {{ui:shape.paraboloid}} | 丸みを帯びた先端へなめらかに細くなる放物面ドームで、反射鏡、ノーズコーン、脚などに便利です。 |
| {{ui:shape.head}} | コスプレ用ヘルメットやヘッドスタンド向けの、顔パーツのない滑らかな頭部・ヘルメット素体です。{{ui:prop.headCrown}}、{{ui:prop.headJaw}}、{{ui:prop.headNeck}}、{{ui:prop.headTop}}で卵形から筒形まで整えられます。 |
| {{ui:shape.egg}} | 中実の卵、または{{ui:prop.eggParts}}でねじ式・差し込み・クリック・ヒンジ・ギザギザ分割の2つの空洞パーツとして印刷できる卵です。{{ui:prop.eggBase}}をオンにすると立てて置けます。 |
| {{ui:shape.torus}} | ハンドル、パッキン、ループなどに使える丸いリング（ドーナツ型）です。{{ui:prop.torusTube}}でリングの太さを決め、{{ui:prop.torusHollow}}で中空パイプ状のリングにできます。 |
| {{ui:shape.sector}} | {{ui:prop.sectorAngle}}で切り出した平らな扇形、円弧リング、またはカーブした長穴です。{{ui:prop.innerDiameter}}でリングの一部にし、{{ui:prop.sectorEndRadius}}で端を丸められます。 |
| {{ui:shape.arrow}} | ツマミ、フタ、ケースなどに回転や向きを示すための平らな矢印です。{{ui:prop.arrowStyle}}で{{ui:arrow.straight}}と{{ui:arrow.curved}}を切り替えたり、{{ui:prop.arrowDouble}}を追加したりできます。 |

**{{ui:library.section.vessels}}**

| 形状 | 用途 |
| --- | --- |
| {{ui:shape.loft}} | ホース変換アダプターのように、四角から丸など2つの異なる断面をなめらかにつなぐ形状です。{{ui:prop.loftWall}}で中空ダクトになり、{{ui:prop.loftSmooth}}でS字カーブになります。 |
| {{ui:shape.tube}} | 丸、四角、六角、八角の断面を持つまっすぐな中空パイプやスリーブです。{{ui:prop.outerDiameter}}、{{ui:prop.innerDiameter}}、{{ui:prop.bentTubeWall}}のうち2つを入力すると残りの1つが自動で決まります。 |
| {{ui:shape.bentTube}} | 最大12個の直線と曲げを組み合わせて、ダクトや配線ルートを作れるパイプやU字チャンネルです。U字チャンネルには{{ui:prop.uChannelLid}}も付けられます。 |
| {{ui:shape.channelTee}} | 分岐と、ほかのチャンネルにはまるアリ溝の端を備えたU字チャンネルです。まっすぐなU字チャンネルで{{ui:prop.channelBranch}}を選んでも同じものになります。 |
| {{ui:shape.pipeFitting}} | 排気・集塵・ホース変換用のエルボ（15°〜180°）、カプラー、チーズ、Y字継手（30°〜60°）、クロス、ダブルY字継手、ダブルエルボ。各端をソケット（{{ui:pipeFitting.connection.socket}}）またはスピゴット（{{ui:pipeFitting.connection.spigot}}）で自由に設定できます。 |
| {{ui:shape.vase}} | 輪郭、リブ、ねじれ、表面模様を自由に組み合わせられる花瓶・バスケット向けの器です。{{ui:prop.vaseVaseMode}}をオンにすると、1本書きのらせん（花瓶モード）で印刷できます。 |
| {{ui:vase.purposePot}} | 底に{{ui:prop.vaseDrainHoles}}を備えた植木鉢で、お好みで合うサイズの{{ui:prop.vaseSaucer}}、インナーポット、壁掛けホルダーも付けられます。 |
| {{ui:prop.vaseLamp}} | 円錐、ベル、ドーム、ランタン、ドラム型から選べ、ソケットホルダーやベース付きのサポート不要ランプシェードです。{{ui:prop.vaseLampBulb}}で電球が中に収まるか確認できます。 |

**{{ui:library.section.holes}}**

| 形状 | 用途 |
| --- | --- |
| {{ui:shape.counterbore}} | 六角穴付きボルト（DIN 912）の頭を表面より下に沈める段付きの{{ui:inspector.hole}}パーツです。{{ui:prop.screwHoleSize}}でサイズを選び、位置調整の余裕が必要なら{{ui:prop.screwHoleSlot}}をオンにします。 |
| {{ui:shape.countersink}} | 皿小ねじ（DIN 7991）を表面とツライチに収める円錐状の{{ui:inspector.hole}}パーツです。{{ui:prop.screwHoleBothSides}}をオンにすると、プレートの両面から皿もみできます。 |
| {{ui:shape.teardrop}} | 横向きでも垂れやサポートなしできれいに印刷できるよう、上端を45°に尖らせた横穴用のねじ{{ui:inspector.hole}}パーツです。 |
| {{ui:shape.port}} | USB、HDMI、DisplayPort、RJ45、オーディオ、パネルボタン、XT60、D-Subコネクタ用のパネル切り欠き{{ui:inspector.hole}}パーツです。{{ui:prop.portPreset}}で種類を選び、印刷した壁に合うよう{{ui:prop.portClearance}}でクリアランスを足せます。 |
| {{ui:shape.keyhole}} | パーツの背面に配置し、壁のネジや釘に引っ掛けてぴったり壁掛けできるようにする鍵穴型の{{ui:inspector.hole}}パーツです。 |
| {{ui:threadInsert.title}} | 選択した本体に、熱圧入式真鍮インサートナット用の下穴（止まり穴）を直接くり抜きます。{{ui:threadInsert.size}}を選び、配置したい面をクリックしてください。 |
| {{ui:magnetPocket.title}} | 選択した本体に、丸型磁石用の凹みポケットと底面の小さな接着剤溜まりを直接くり抜きます。{{ui:magnetPocket.size}}を選び、配置したい面をクリックしてください。 |
| {{ui:drillJig.title}} | 面の穴を木や金属にもあけるための、ガイド穴の付いた板を作ります。プリントして使います。面をクリックして{{ui:drillJig.size}}を選んでください。ボディ自体は変わりません。 |

**{{ui:library.section.connections}}**

| 形状 | 用途 |
| --- | --- |
| {{ui:shape.thread}} | {{ui:inspector.threadRole}}を使って、メートルねじ、インチねじ、管用ねじ、ボトル規格のねじ棒・ボルト・ナット・めねじ用{{ui:inspector.hole}}パーツを作ります。印刷したねじが滑らかに回るよう{{ui:prop.clearance}}を調整してください。 |
| {{ui:shape.washer}} | ボルトの荷重を分散したり部品同士の間隔を調整したりするISO 7089準拠の平座金で、サイズは{{ui:prop.washerSize}}で指定します。 |
| {{ui:shape.finishingWasher}} | 木材やパネルの上で皿ねじをきれいに受け止める、お椀型の飾り座金です。サイズは{{ui:prop.screwHoleSize}}で合わせます。 |
| {{ui:shape.turningKnob}} | 市販のボルト、ナット、インサート、シャフトを取り付けて手で回せるツマミです。{{ui:prop.turningKnobGrip}}で外側のつまみ形状を、{{ui:prop.turningKnobCenter}}で中心の穴やポケットを選びます。 |
| {{ui:shape.hinge}} | ピンあり、ピンなし、コーン、着脱式、スナップ式の5種類から選べ、ねじ穴も付けられる一体印刷ヒンジです。{{ui:prop.hingeClearance}}で動きの滑らかさを調整し、{{ui:prop.hingeAngle}}で開閉具合を確認できます。 |
| {{ui:shape.foldingHandle}} | {{ui:foldingHandle.mount}}の選択により、壁面に平らに畳むか凹みトレイに収まる一体印刷の持ち手です。{{ui:foldingHandle.play}}で関節が剥がれやすくなる隙間を調整します。 |
| {{ui:shape.dovetail}} | 2つの部品を一方向にスライドさせてしっかり固定するアリ溝ジョイントです。{{ui:prop.dovetailClearance}}を付けて{{ui:inspector.hole}}として複製すると、噛み合う受け溝をくり抜けます。 |
| {{ui:shape.pipeClamp}} | 1本または2本のパイプやケーブルを固定するクランプです。{{ui:pipeClamp.parts}}で{{ui:pipeClamp.onePiece}}、{{ui:pipeClamp.twoHalves}}、{{ui:pipeClamp.strap}}、{{ui:pipeClamp.pClip}}を切り替えられます。 |

**{{ui:library.section.enclosure}}**

| 形状 | 用途 |
| --- | --- |
| {{ui:shape.screwBoss}} | ケース内部で熱圧入インサートやタッピングねじを固定する、面取り穴付きの丸いボス柱です。{{ui:prop.screwBossFastener}}で固定方法を選び、背の高いボスには{{ui:prop.screwBossGussets}}で補強リブを付けられます。 |
| {{ui:shape.snapFit}} | ねじなしでフタをパチンと留められる、弾性のあるスナップフックと受け爪のセットです。{{ui:prop.snapFitPart}}で両方または片方だけを配置し、{{ui:prop.snapFitRetainAngle}}で外せるか永久固定かを決められます。 |
| {{ui:shape.latch}} | 2つの壁側ピンとパチンと留めるクリップで構成される外付けボックスラッチです。{{ui:prop.snapFitPart}}で一体配置と個別配置を選び、{{ui:prop.latchSpacing}}でフタの合わせ目に合わせます。 |
| {{ui:shape.rib}} | 薄い壁や底板を補強する真っ直ぐなリブや三角の隅補強材です。{{ui:prop.ribFoot}}をオンにすると、反りを防ぐために接地面の広いベースが付きます。 |
| {{ui:shape.panelScale}} | フロントパネル用の目盛りと正立数字を {{ui:panelScale.type}} から {{ui:panelScale.type.dial}} または {{ui:panelScale.type.linear}} で作成します。{{ui:inspector.hole}} で彫り込みに切り替え、{{ui:panelScale.addShaftHole}} や {{ui:panelScale.addSliderSlot}} で対応する穴を追加できます。 |
| {{ui:shape.tyre}} | 模型の乗用車、トラック、トラクター用のタイヤです。{{ui:wheel.preset}} を選ぶか、実物の {{ui:wheel.designation}} と {{ui:wheel.scale}} を入力してから、断面、{{ui:tyre.tread}}、{{ui:tyre.text}} を決めます。{{ui:wheel.addRim}} を押すと、ぴったり合うホイールが中に置かれます。 |
| {{ui:shape.rim}} | 同じ寸法のタイヤに合うホイールです。{{ui:rim.style}} でスポークかディスクを選び、ハブには {{ui:rim.bolts}} と {{ui:rim.cap}} を設定できます。{{ui:rim.axle}} は丸、D カット、四角、六角形の車軸に合わせられます。{{ui:wheel.addTyre}} を押すと、ぴったり合うタイヤがはめて置かれます。 |

**{{ui:library.section.mechanics}}**

| 形状 | 用途 |
| --- | --- |
| {{ui:shape.spring}} | コイルばね、板波ばね、ぜんまい風の渦巻きばねなど、しなる印刷パーツを作れるばねです。形状は{{ui:prop.springForm}}で選びます。 |
| {{ui:shape.gear}} | {{ui:inspector.gearType}}で平歯車、はすば歯車、やまば歯車、かさ歯車、内歯車、ラック、ウォーム、ウォームホイール、ラチェットを作れます。噛み合わせる歯車同士は{{ui:prop.gearModule}}を同じ値にしてください。 |
| {{ui:shape.wormGearSet}} | ウォームとカーブしたウォームホイールを噛み合った位置関係のまま配置し、省スペースで高減速比の直角ドライブをすぐ作れます。 |
| {{ui:shape.hirth}} | 上下反転したコピー同士が一定角度ごとにガッチリ噛み合う歯付きカップリング円板です。{{ui:prop.hirthProfile}}を{{ui:hirth.profileSaw}}に切り替えると一方向ラチェットになります。 |
| {{ui:shape.pulley}} | フランジ、ハブ、モーター軸またはベアリング用の穴を備えたGT2/HTD/T5/AT5タイミングベルト・Vベルト用プーリーです。{{ui:prop.pulleyGroove}}でベルト種類を選び、{{ui:prop.pulleyBearing}}でベアリング座を追加できます。 |
| {{ui:shape.ropePulley}} | ひも、ロープ、ワイヤー用の丸底溝と両側フランジを持つ滑車ホイールで、オプションで{{ui:prop.pulleyBearing}}も付けられます。 |
| {{ui:shape.knurl}} | ツマミや工具のグリップ向けに、直線・クロス・丸溝の滑り止め加工を施した円柱です。模様は{{ui:prop.knurlPattern}}で選びます。 |
| {{ui:shape.bearing}} | 外れない2つのリングがサポートなしで一体印刷できる滑り軸受です。608などの{{ui:prop.bearingPreset}}を選び、お使いのプリンターに合わせて{{ui:prop.bearingClearance}}を調整してください。 |

**{{ui:library.section.machineParts}}**

| 形状 | 用途 |
| --- | --- |
| {{ui:shape.stepperMotor}} | マウントやケース設計用の実寸NEMA 17ステッピングモーターのテンプレートです。{{ui:stepperMotor.clearance}}と{{ui:stepperMotor.pilotReach}}を設定して{{ui:inspector.hole}}に切り替えると、モーター用の穴を自動でくり抜けます。 |
| {{ui:shape.linearRail}} | プリンターなどの機械を設計するための、キャリッジ付きの実寸のMGN9またはMGN12レール。キャリッジはレールに沿ってドラッグでき、どちらも{{ui:inspector.hole}}に切り替えると、収まる場所とねじ穴を切り抜きます。 |

**{{ui:library.section.systems}}**

| 形状 | 用途 |
| --- | --- |
| {{ui:shape.gridfinity}} | 42 mmグリッドに準拠したGridfinity収納ビン、トレイ、ベースプレートを{{ui:prop.gridfinityType}}から選んで作成できます。仕切り、ラベル、取り出しやすいスクープ、積み重ね用リップも設定可能です。 |
| {{ui:shape.toolInsert}} | 写真やSVGから工具の輪郭をなぞったポケット付き整理トレイで、引き出し用にも{{ui:toolInsert.base.gridfinity}}ベースにも対応します。 |
| {{ui:shape.sbcBoard}} | Raspberry Pi、ESP32、Arduinoなどの基板用ケースを作るための実寸テンプレートです。{{ui:sbcBoard.reach}}を設定して{{ui:inspector.hole}}にすると、各コネクタがケースの壁をそのまま貫通して穴を開けます。 |
| {{ui:shape.fan}} | ダクトやマウント設計用の、5015や4010などのシロッコファン・軸流ファン実寸テンプレートです。{{ui:fan.inletReach}}と{{ui:fan.outletReach}}を指定して{{ui:inspector.hole}}にすると、通気口とねじ穴をくり抜けます。 |
| {{ui:shape.vesaPlate}} | モニターやミニPC用の75 × 75 mmまたは100 × 100 mmのVESA 4つ穴配置を備えた平らな取付プレートです。規格は{{ui:vesaPlate.pattern}}で選びます。 |
| {{ui:shape.energyChain}} | 動くケーブルを保護・案内する渦巻き配置の一体印刷ケーブルキャリアで、両端のマウントも付けられます。{{ui:energyChain.size}}を選び、リンクがスムーズに動くよう{{ui:energyChain.pinPlay}}を調整してください。 |
| {{ui:shape.drawerCabinet}} | 平らにプリントして差し込む壁と、それに合う引き出しからなる小物用のキャビネットです。外寸と引き出しの数を選び、{{ui:drawerCabinet.part}}でプリントするものを選びます。 |
| {{ui:shape.marbleTrack}} | ビー玉コースターやミニカー用の直線・カーブ・スパイラルレールで、位置合わせピン穴はフィラメントが通るサイズになっています。 |

**{{ui:library.section.wallSystem}}**

| 形状 | 用途 |
| --- | --- |
| {{ui:shape.skadis}} | 40 mmピッチ・5 × 15 mmスリット用の有孔ボードフックプレートで、フラットな板のほか{{ui:prop.skadisHookStyle}}からJフック、ダブルアーム、フォーク、棚、ピンを選べます。{{ui:prop.skadisSnapLock}}をオンにすると浮き上がって外れるのを防げます。 |
| {{ui:shape.skadisBin}} | 背面フック付きのオープンな有孔ボード用収納ボックスで、ラベルホルダー、指掛け切り欠き、仕切りも付けられます。{{ui:prop.skadisSnapLock}}をオンにすると中身を取る際に外れにくくなります。 |
| {{ui:shape.skadisCup}} | ペン、工具、スプレー缶向けの丸型または楕円形の背面フック付き有孔ボードカップです。{{ui:prop.skadisFloor}}を0にすると底のないリングホルダーになります。 |
| {{ui:shape.skadisBoard}} | 40 mmピッチ・5 × 15 mmスリットを備えた印刷できる有孔ボードで、壁スペーサーや軽量化パターンも付けられます。造形ベッドより大きい場合は{{ui:prop.skadisSplit}}で分割できます。 |
| {{ui:shape.skadisRail}} | 25 mmピッチの縦型鍵穴スリットを備えた背板で、丸形または八角形の壁掛けペグに差し込んで使います。形状は{{ui:prop.skadisRailSlot}}で選びます。 |
| {{ui:shape.skadisRailPeg}} | {{ui:shape.skadisRail}}に合う皿ねじ穴付きの20 mm丸型壁ペグ単体です。壁や板にねじ止めしてアクセサリーを掛けられます。 |
| {{ui:shape.skadisOpenGrid}} | 28 mmセルグリッドと縁の連結ポケットを備えたモジュール式openGridウォールタイルです。{{ui:prop.skadisOpenGridType}}で{{ui:skadis.openGridFull}}または{{ui:skadis.openGridLite}}を選べます。 |
| {{ui:shape.skadisOpenGridSnap}} | 28 mmのopenGridセルにカチッとはまる前面ツライチのクリップで、自作ホルダーとグループ化して使えます。{{ui:prop.skadisOpenGridType}}でボードに合わせて{{ui:skadis.openGridSnapFull}}または{{ui:skadis.openGridSnapLite}}を選びます。 |
| {{ui:shape.skadisOpenGridConnector}} | 隣り合う2枚のopenGridボードの縁ポケットにパチンとはまり、端同士をぴったり連結する両側クリップです。 |
| {{ui:shape.skadisTClip}} | サポートなしで{{ui:shape.skadisTClipSeat}}を通して5 × 15 mmスロットに90°ひねって固定できる有孔ボード用ファスナーです。{{ui:skadis.tClipStandard}}または{{ui:skadis.tClipFlush}}を選べます。 |
| {{ui:shape.skadisTClipSeat}} | 自作パーツに{{ui:shape.skadisTClip}}を取り付けるための凹み受け座です。{{ui:prop.tClipSeatHole}}をオンにして{{ui:prop.tClipSeatWall}}を設定すると、グループ化時に丸い取付穴を自動でくり抜きます。 |
| {{ui:shape.skadisJoiner}} | 2枚の有孔ボードの継ぎ目を裏側からつなぎ、40 mmスリットグリッドの並びをそろえるピン付きの平らな裏板です。 |
| {{ui:shape.skadisEdgeJoiner}} | 2枚の有孔ボードが接する外周のフチにスライドして挟み、スリットを塞がずに連結できるスリムなC型クリップです。 |
| {{ui:shape.skadisSnapPeg}} | 上部にバネ機構が一体化した単体の有孔ボード用ペグです。5 × 15 mmスロットにパチンとはまり、掛けた物を取るときも抜け落ちません。 |
| {{ui:shape.frenchCleat}} | 斜めに噛み合う1対のウォールレールで、重い物もしっかり掛けられ、持ち上げるだけで外せます。{{ui:frenchCleat.part}}で両方のレールまたは片側だけを選べます。 |
| {{ui:shape.shelfConnector}} | 木板や印刷した板を差し込んで棚を組み立てられるU字チャンネルブラケットです。{{ui:prop.shelfConnectorType}}でコーナー、T字、十字、直線、3Dコーナーの形を選べます。 |

**{{ui:library.section.lettering}}**

| 形状 | 用途 |
| --- | --- |
| {{ui:shape.text}} | 内蔵フォントや手持ちのフォントで立体文字を作成できます。{{ui:prop.textCurved}}をオンにすると円弧状に、{{ui:prop.textPath}}を使うと自由な曲線に沿って文字を並べられます。 |
| {{ui:shape.braille}} | ラベルや案内板向けのISO 17049規格に準拠した点字（触覚ドット）です。テキストを入力し、{{ui:braille.grade}}で変換方式を選びます。 |
| {{ui:shape.nameTag}} | 立体文字、フチ、ハトメ穴を備え、印刷可能な色分けレイヤーに分かれたキーホルダー・荷物タグです。{{ui:nameTag.flush}}をオンにすると、すべての色が表面フラットに下向き印刷できます。 |
| {{ui:shape.iconTag}} | 手持ちのSVG、PNG、JPGアイコンを色分けレイヤーにして作る印刷可能なバッジやタグです。印刷プレートを埋める枚数の指定もできます。 |
| {{ui:shape.qrCode}} | URL、Wi-Fi接続、連絡先カード用の2色印刷に対応した立体QRコードです。{{ui:qrCode.style}}でコード単体、浮き彫り、彫り込みから選べます。 |
| {{ui:shape.lightLetters}} | テキスト、平らなボディ、SVG から作る、光る看板のパーツです。1 文字ごとに、LED テープが入るケースと、光を通すカバーができます。カバーを壁の上にのせるか中にはめるかは{{ui:lightLetters.cover}}で選び、文字はバーや板でつなげます。 |
| {{ui:shape.tubeHolder}} | 曲がるシリコン製のLEDチューブ（ネオンフレックス）をはめる、前が開いた溝です。立体やSVGの輪郭、開いた線、単語の文字に沿って作れます。チューブの大きさ、はみ出す長さ、どこまで曲がるかを決めると、切る長さをウィンドウが教えてくれます。 |

**{{ui:library.section.decorative}}**

| 形状 | 用途 |
| --- | --- |
| {{ui:shape.star}} | オーナメント、スタンプ、くり抜きに使える多角星形です。{{ui:prop.starPoints}}と{{ui:prop.starInnerSize}}を変えると、鋭い星形からずんぐりしたバッジ形まで作れます。 |
| {{ui:shape.heart}} | ギフト、ペンダント、象嵌向けの立体ハートです。{{ui:prop.heartTipFillet}}で下端の尖りを丸められ、{{ui:editor.tool.cookieCutter}}を使うとクッキー型にもなります。 |
| {{ui:shape.crescent}} | アクセサリー、ペンダント、象嵌向けの三日月です。{{ui:prop.crescentThickness}}で弧の太さを変え、{{ui:prop.crescentTipFillet}}で両端の尖りを丸められます。 |
| {{ui:shape.patties}} | ステンシル、通気グリル、スタンプ用に、ハニカム・格子・ストライプ・ハートなどの穴や凸模様を並べたプレートです。{{ui:prop.pattiesPattern}}と{{ui:prop.pattiesMode}}で設定します。 |
| {{ui:shape.pictureFrame}} | 写真やリトファン用の裏段差（落とし込み）、裏板、スタンド、壁掛けフックを備えた印刷可能なフォトフレームです。 |
| {{ui:shape.lithophane}} | 光を透かすと写真が浮かび上がる薄い板です。平らな形、カーブした形、丸いランプ、4 面のランタンにできます。{{ui:lithophane.load}} で自分の写真を読みこむと、光を当てたときの見え方がすぐカードに表示されます。 |
| {{ui:shape.lithophaneStand}} | 平らなリトファンを差し込む溝のあるバー、またはランプ用の丸い台座か四角い台座です。台座には LED ティーライトや、E27・E14 のソケットが入ります。 |

**{{ui:library.section.helpers}}**

| 形状 | 用途 |
| --- | --- |
| {{ui:shape.ruler}} | 接している図形のサイズを画面上でリアルタイムに表示・編集できる定規で、エクスポートには含まれません。垂直に立てると高さを測れます。 |

**{{ui:library.section.architecture}}**

| 形状 | 用途 |
| --- | --- |
| {{ui:archPart.cat.cottage}} | 鉄道模型の各種スケールに合わせた、英国コテージ風のドア、ダイヤ格子窓、上下分割の厩舎ドア、眉型ドーマー、石積み煙突のパーツ集です。 |
| {{ui:archPart.cat.klinker_stadthaus}} | ジオラマ向けのレンガ造りタウンハウス窓、馬車門、店舗ファサード、レンガアーチ、笠木パーツです。{{ui:archPart.addCutout}}を使うと壁に合う開口も一緒に作れます。 |
| {{ui:archPart.cat.viktorianisch}} | 歴史的建築模型向けのヴィクトリア朝二連アーチ窓、上げ下げ窓、英国式店舗フロント、アーケード、箱型出窓のパーツです。 |
| {{ui:archPart.cat.industrie}} | 工場モデル向けの鋳鉄製工場窓、作業場ゲート、引き戸、ノコギリ屋根の天窓、中空煙突です。{{ui:archPart.addCutout}}で対応する壁穴も同時に追加できます。 |
| {{ui:archPart.cat.western}} | 西部劇ジオラマ向けのウエスタン酒場のスイングドア、看板建築風の正面ファサード、庇付きベランダドア、破風窓です。 |
| {{ui:archPart.cat.gotik}} | 城や教会向けのゴシック尖頭トレサリー窓、二連ランセット窓、バラ窓、切妻ポータル、狭間（矢狭間）、ガーゴイルです。 |
| {{ui:archPart.cat.schilder}} | 好きな文字を入れられる、歴史的な吊り下げ看板ブラケット、紋章盾、ウエスタン風の吊り看板、店舗看板です。吊り下げ看板には{{ui:archPart.textBothSides}}をオンにすると両面表示になります。 |
| {{ui:archPart.cat.klassisch}} | クラシックな欧州風アーチ窓、鎧戸・花台付きの窓、丸窓、パネルドア、納屋扉、出窓のパーツ集です。{{ui:archPart.addCutout}}で壁の抜き穴も一緒に追加できます。 |
| {{ui:archPart.cat.dach}} | 切妻・三角・かまぼこ・片流れの各種ドーマーと中空煙突で、傾斜屋根にそのまま載せられます。{{ui:archPart.roofAngle}}で屋根の勾配に合わせられます。 |
| {{ui:shape.houseRoof}} | 切妻、寄棟、半寄棟、ギャンブレル、マンサード、片流れから{{ui:houseRoof.type}}で選べる模型住宅用の屋根一式で、サポートなしで平らに印刷できるよう設計されています。 |
| {{ui:shape.corrugatedSheet}} | 波板、折板、リブ、Rパネル、Agパネル、立平葺きなどのトタン・金属波板の屋根材や壁材です。種類は{{ui:prop.corrugatedType}}で選びます。 |
| {{ui:shape.windowFrame}} | 建築模型用にミリメートル単位で等間隔の桟を配置した、平らな格子窓枠です。 |
| {{ui:shape.cagedLadder}} | 模型のサイロ、タンク、工場壁面用の直立固定はしごで、オプションで{{ui:cagedLadder.cage}}も付けられます。 |
| {{ui:shape.entryStairs}} | 建築模型用の踊り場とオプション手すり付きの短い玄関階段で、{{ui:entryStairs.style}}から頑丈なコンクリート風かオープンな木製風を選べます。 |
| {{ui:shape.gratingPlatform}} | 各辺ごとに手すりを切り替えられ、はしご用開口も付けられる工場用作業足場デッキです。{{ui:gratingPlatform.grating}}で凹凸レリーフか貫通グレーチングを選べます。 |
| {{ui:shape.latticeTower}} | 互いに積み重ねられるアンテナ塔のパーツ：トラスの中間部、パイプ用スリーブ付きの頂部、ベースプレート、トッププレート。 |

**{{ui:library.section.bricks}}**

| 形状 | 用途 |
| --- | --- |
| {{ui:brick.entry.plate}} | 上にポッチ、裏面に挟み込み用のチューブを持つ、床面や薄い層向けの高さ1プレート（3.2 mm）の平らなブロックプレートです。 |
| {{ui:brick.entry.tile}} | 床の仕上げや天面、きれいな縁取りに使える、上面ポッチなしの滑らかな1プレート厚ブロックタイルです。 |
| {{ui:brick.entry.jumper}} | グリッドの中間にポッチが配置されており、上のブロックを半ポッチ分ずらして組める平らなオフセットプレートです。 |
| {{ui:brick.entry.corner}} | 壁や縁を90°の角に沿ってきれいに折り返せるL字型のコーナープレートです。 |
| {{ui:brick.entry.baseplate}} | 裏面が平らでテーブルの上にそのまま安定して置ける、16 × 16ポッチの大きな土台ベースプレートです。 |
| {{ui:shape.brick}} | 8 mmポッチ間隔の標準的な3プレート高（9.6 mm）の組立てブロックです。お使いのプリンターでちょうど良くはまるよう{{ui:brick.play}}を調整してください。 |
| {{ui:brick.entry.slope}} | 傾斜屋根や斜めの装飾に使える、上面に1列のポッチが付いた定番の45°スロープブロックです。 |
| {{ui:brick.entry.slopeFlat}} | 緩やかな屋根、スロープ、車のボンネット向けの浅い角度のゆるやかなスロープブロックです。 |
| {{ui:brick.entry.slopeSteep}} | 急勾配の切妻、塔、急斜面の壁に使える、高さ6プレート分の背の高い急角度スロープブロックです。 |
| {{ui:brick.entry.slopeInverted}} | オーバーハング、アーチ、船体向けに、下側が内側へ斜めに切り込まれた逆スロープブロックです。 |
| {{ui:brick.entry.ridge}} | 2枚の屋根スロープが合わさる頂上を覆う、両側が傾斜した棟（むね）ブロックです。 |
| {{ui:brick.entry.round}} | 柱、塔、タンクなどに使える高さ3プレート分の円柱ブロックです。 |
| {{ui:brick.entry.roundPlate}} | ライト、ボタン、丸い層作りに使える厚さ1プレート分の薄い丸型プレートです。 |
| {{ui:brick.entry.cone}} | 尖塔、ロケット、煙突、ノーズ向けの、上に1つポッチが付いた先細りの円錐ブロックです。 |
| {{ui:brick.entry.arch}} | 橋、門、アーケード向けに、下側が丸くくり抜かれた架け渡し用のアーチブロックです。 |
| {{ui:brick.entry.steps}} | ミニチュアの階段用に、後ろに向かって1ポッチ列ずつ段々に高くなる階段ブロックです。 |
| {{ui:brick.entry.gutter}} | 雨どい、レール、ケーブルガイドなどに使える、上面に溝が通ったポッチなしのチャンネルブロックです。 |
| {{ui:brick.type.figure}} | 2つのポッチの上に立ち、正面を示す鼻が付いた一体型のミニチュアブロック人形です。{{ui:brick.plates}}を変えると子どもサイズにも大人サイズにもなります。 |
| {{ui:brick.type.movingFigure}} | 平らに並べて印刷し、パチンと組み立てると頭が回り腕が振れる4パーツ構成の可動ブロック人形です。{{ui:brick.play}}で関節のはめ合いをきつめにも緩めにも調整できます。 |
| {{ui:brick.entry.pinHole}} | 軸やコネクタピンを通すための丸い横穴が側面に並んだビームブロックです。 |
| {{ui:brick.entry.large}} | 大きな握りやすいブロックや頑丈な作品向けの、2倍スケール（16 mmポッチ間隔）の大型組立てブロックです。 |
| {{ui:brick.entry.mini}} | コンパクトなマイクロモデルや細部の表現に向いた、半分スケール（4 mmポッチ間隔）のミニ組立てブロックです。 |

**{{ui:library.section.bricksBuild}}**

| 形状 | 用途 |
| --- | --- |
| {{ui:brick.entry.window}} | ブロックの壁にそのままはめ込める、幅4ポッチ・高さ9プレート分の背の高い窓枠です。 |
| {{ui:brick.entry.windowWide}} | 広い家の正面やショーウィンドウ向けの、幅6ポッチ・高さ6プレート分の横長窓枠です。 |
| {{ui:brick.entry.door}} | ブロック人形が通れる高さに設計された、幅4ポッチ・高さ18プレート分のドア枠です。 |
| {{ui:brick.entry.fence}} | 手すり、庭、バルコニー向けの、幅4ポッチ・高さ3プレート分の格子柵パーツです。 |

**{{ui:library.section.bricksMotion}}**

| 形状 | 用途 |
| --- | --- |
| {{ui:brick.entry.gear}} | ポッチグリッド上で噛み合う、十字軸穴付きの小さな2ポッチ幅ブロック歯車（16歯）です。{{ui:prop.boreRotation}}で軸に対する歯の向きを合わせられます。 |
| {{ui:brick.entry.gearMedium}} | 十字軸穴付きの中型3ポッチ幅ブロック歯車（24歯）で、2つを3ポッチ離して並べるとぴったり噛み合います。 |
| {{ui:brick.entry.gearLarge}} | 低速・高トルクのブロック駆動装置向けの、十字軸穴付き大型5ポッチ幅ブロック歯車（40歯）です。 |
| {{ui:brick.entry.wheel}} | 平らに印刷できるよう形を整えた、車両や滑車用の十字軸穴付き3ポッチ径ブロックホイールです。 |
| {{ui:brick.entry.axleHole}} | シャフトをそのまま下へ通せるよう、4つのポッチの真ん中に垂直の軸穴を開けた2 × 2プレートです。 |

**{{ui:library.section.bricksHinge}}**

| 形状 | 用途 |
| --- | --- |
| {{ui:brick.entry.hinge}} | コンパクトな1 × 2のヒンジプレートです。2つ印刷して片方を反転させ、1.75 mmフィラメントを軸として通して使います。 |
| {{ui:brick.entry.hingeWide}} | 重めのフタ、スロープ、折り畳み壁向けの幅広2 × 4ヒンジプレートで、同じく1.75 mmフィラメントをピンとして連結します。 |

**{{ui:library.section.bricksAdapter}}**

| 形状 | 用途 |
| --- | --- |
| {{ui:brick.type.studHoles}} | 平らな底面とグループ化することで、自作パーツをブロックの上にはめ込めるようにするポッチ穴の配列です。 |
| {{ui:brick.type.undersideHole}} | ブロックプレートの掴みチューブを備えた中空の裏面形状を、自作パーツにワンステップでくり抜きます。 |
| {{ui:brick.type.looseStuds}} | プレートなしでポッチだけを並べたパーツで、平らな上面に配置してグループ化すると他のブロックを上に組めます。 |

## シェイプの設定

シェイプを選ぶと、すぐに右側に設定が表示されます。いちばん上は名前で、となりのえんぴつ（{{ui:outliner.rename}}）を押すと新しい名前を入力できます。[[Enter]] で確定し、[[Esc]] でキャンセルします。空のままにすると、もとのシェイプ名にもどります。さらに右にあるカギのアイコンはまちがって動かさないようにロックし、目のアイコンはシェイプをかくします。いちばん左の矢印を押すと、設定をタイトルバーだけにたためます。その下のカード（{{ui:inspector.properties}}、{{ui:inspector.position}}、{{ui:inspector.rotation}}、{{ui:inspector.taper}}、{{ui:inspector.twist}}や特別なシェイプのカード）は、タイトルをクリックすると開いたり閉じたりできます。どのカードを開いたままにしたかは layerling が覚えており、次のシェイプや次に開いたときも引き継がれます。

設定パネルはふだん右はしにくっついています。見たい場所にかぶってしまうときは、タイトルバーをドラッグすると好きな場所へ浮かせて動かせます。次のシェイプを選んだときもその場所にとどまります。右上にもどしてドロップするか、タイトルバーをダブルクリックすると、また右はしにくっつきます。パネルを浮かせていたり、たたんだりしているあいだは、スナップの間かくの設定はパネルの下から作業平面の右下に移動します。

![円柱の設定。ソリッドか穴か、直径と高さを数字とスライダーで変えられます。](shot:editor-overview)

- **{{ui:inspector.solid}}か{{ui:inspector.hole}}：** ソリッドは材料として残り、穴は材料を切り抜きます。{{ui:inspector.solid}}をクリックすると色の一覧が開き、そこで自分で作った色はあとから{{ui:inspector.recentColors}}に最大 8 色まで並びます。くわしくは[ソリッドと穴](chapter:solids-and-holes)を見てください。{{ui:inspector.keptColors}}の行にあるピンを押すと、選んだ色をずっと残しておけます。専用の行に並んで新しい色に押し出されず、同じピンをもういちど押すと外せます。このブラウザーには 21 色まで残せます。
- **{{ui:inspector.transparent}}：** 後ろにあるシェイプを見たいときなどに、ボディをすけて見えるようにします。
- **{{ui:inspector.finish}}：** 色の一覧の下にあり、完成イメージを確認するときに使います。{{ui:finish.matte}}、{{ui:finish.glossy}}、{{ui:finish.metal}}、{{ui:finish.brushed}}、{{ui:finish.wood}}、{{ui:finish.stone}}、そして内側から照らされたように見える{{ui:finish.glow}}から選べます。色は選んだ色のままなので、灰色の金属ならスチール、金色の金属なら真鍮のように見えます。木は長さ方向に年輪が入り、石はすじのあるまだら模様になります。その下の{{ui:inspector.finishPresets}}（{{ui:finishPreset.steel}}、{{ui:finishPreset.brass}}、{{ui:finishPreset.oak}}など）は、ワンクリックで見た目とそれに合った色をまとめて設定します。{{ui:finish.standard}}を選ぶと見た目をもとにもどせます。これは{{ui:inspector.transparent}}と同じように画面での見え方だけを変えるので、実際のプリントやファイル内の色、どのエクスポートでも変わりません。
- **{{ui:inspector.multicolor}}：** グループやバンドルで使い、[[Shift]]+[[M]] で切り替えられます。オンにすると、グループの中のどのパーツも自分の色で表示されます。穴で切り抜いて 1 つのボディになったグループでも同じです（穴であいた壁は、切り抜かれたボディの色になります）。グループの 2 つのパーツが同じ面で重なっているときは、オブジェクト一覧で上にあるパーツの色が重なった部分に出ます。バンドルでは、そこに小さいほうのパーツが見えます。グループ全体の色を選ぶとマルチカラーがオフになり、グループ全体がその色になりますが、各パーツのもとの色は奥に残っているので、もういちどオンにするともどります。バンドルは最初からオンになっており、オフにするとバンドル全体が 1 色で表示され、エクスポートも 1 色になります。新しく作ったソリッドだけのグループは最初はオフで、1 つのボディとして表示されます（以前に作ったグループはパーツごとの色のままです）。あるグループでオンにすると、そのあと作るグループも最初からオンになり、どこかのグループでまたオフにするまで続きます（ブラウザーがこれを覚えています）。3MF でエクスポートすると各パーツがそれぞれの色を保つので、スライサーでパーツごとにフィラメントを割り当てられます。OBJ では頂点に色を持たせるため、2 色の境目が少しギザギザになります。スイッチの下の{{ui:inspector.partColors}}には、グループやバンドルの中のソリッドパーツ（12 個を超えると一覧は出ません。穴は省かれ、1 つのメッシュにまとめられたグループでは表示されません）と色の見本が並びます。1 つ色を選ぶだけでグループを開かずにそのパーツだけの色を変えられ、元に戻すの 1 回分になります。複数色の{{ui:editor.tool.bundle}}を、読み込んだボディや穴と一緒にグループ化しても色は保たれます。グループはスイッチがオンの状態で始まります。色をぬったボディが入ったグループも同じです。
- **{{ui:inspector.properties}}：** サイズやそのシェイプだけの設定が並びます。円柱なら直径、高さ、辺の数です。丸いパイプやリングでは、{{ui:prop.outerDiameter}}、{{ui:prop.innerDiameter}}（決まった太さの軸にはめるブッシュなどに使います）、壁の厚さの 3 つのうち、どの順番で 2 つを入力しても残りの 1 つが決まります。最後に入力した値がそのまま残り、3 つ目がそれに合わせて変わります。たとえば壁を 1 mm にしてから外径を 30 mm にすると、内径は 28 mm になります。まだどれも入力していないときは、外径を変えると穴の大きさはそのままで壁の厚さが変わり、内径を変えると外径はそのままで壁の厚さが変わります。また、穴をパイプより広くすると壁の厚さ分だけ外径が大きくなります。パイプの長さはその高さです。どちらかの辺を引っ張って丸くなくなったパイプは、1 つの外径のかわりに「長さ」と「幅」を持ち、幅を変えても壁の厚さは変わりません。{{ui:prop.bentTubeProfile}}と{{ui:prop.bentTubeInnerProfile}}では、まっすぐなパイプも{{ui:shape.bentTube}}と同じように、外側や内側に{{ui:bentTube.profileSquare}}、{{ui:bentTube.profileHexagon}}、{{ui:bentTube.profileOctagon}}（対辺距離で計測）を選んだり、{{ui:bentTube.innerNone}}で中身の詰まった棒にしたりできます。その場合も、チューブより大きい内側の寸法を入力すると、壁の厚さはそのままでチューブが大きくなります。歯車なら歯の数、ばねなら巻き数がここにあります。初期値から変えた項目には名前のとなりに小さな矢印がつき、クリックすると「元に戻す」とはちがって、そのあとにほかの操作をしていても、その値だけを初期値にもどせます。ここのスライダーやワークスペース設定のスライダーをダブルクリックしても同じことができます。長さのスライダーをマウスでドラッグするとスナップの間かくに合うので、高さなどがきりのよいミリメートルになります（グリッドがオフのときや短いスライダーでは合いません）。直接入力した数字や、スライダー上での矢印キー操作は正確な値のままです。いちばん下の{{ui:inspector.saveDefaults}}を押すと、いまの値がこの種類のシェイプの最初の値になり（設定の{{ui:workspace.shapeDefaults}}と同じです）、{{ui:inspector.resetDefaults}}でアプリの最初の値にもどります。{{ui:prop.tubeBoreHole}}をオンにすると、パイプをグループ化したときに内側の穴も「穴」として働きます。いっしょにグループ化したパーツの壁も切り抜くので、T 字につないだ 2 本のパイプの中がつながります。穴のある曲がりパイプにも同じスイッチがあります。 外側・内側ともに円形のパイプでは、{{ui:prop.bellEnd}} で片端または両端を同じ外径のパイプが入る受け口ソケットに広げられます。{{ui:prop.bellDepth}} と {{ui:prop.bellClearance}}（プリンターの実測クリアランスが初期値）を設定でき、内側に45°のストッパー円錐が付きます。受け口を下にして造形プレートに置くと45°の円錐によりサポート不要で印刷でき、上向きでも印刷できます。まず短い試し刷りで嵌合を確認してください。なお、3D印刷の差し込み接合は気密性を保証するものではありません。
- **{{ui:inspector.makeEllipse}}：** 円柱にだけあります。円柱はいつも丸いので直径が 1 つだけで、どのハンドルを動かしても両方向がいっしょに変わります。だ円にしたいときはこれを押すと{{ui:shape.ellipse}}になり、同じ形のまま長さと幅を別々に決められます。面取りやフィレット、壁が付いた円柱、巻き付けたもの・切り取ったもの・グループ化したもの、あるいはすでにメッシュになっている円柱はこの方法では変えられないので、そういうときは最初から{{ui:shape.ellipse}}を使ってください。
- **{{ui:inspector.taper}}：** 坂やじょうごのように、上と下で大きさを変えます。{{ui:inspector.keepProportions}}をオンにすると、同じはしの長さと幅がもとの比率を保ったままいっしょに変わるので、正方形の上面は正方形のまま保たれます。上と下は別々に変えられます。グループでは、値はすべてのパーツをまとめたものです。個々のパーツの値は{{ui:group.edit}}で表示できます。上面の寸法のかわりに、{{ui:prop.taperAngleWidth}}と{{ui:prop.taperAngleDepth}}で側面の角度を指定することもできます。0°は垂直です。プラスは上に向かって広がり、マイナスは狭まります。底面はそのままで、上面が合わせて変わります。あとで高さを変えたときも同じです。上面の寸法を入力すると、角度は解除されます。星形のように辺がななめの輪郭では、いちばん外側の点での角度です。
- **{{ui:inspector.twist}}：** 下に対して上をねじったり、横へずらしたりします。ねじれた柱や斜めの塔などが作れます。{{ui:prop.twistRoundHint}}
- **{{ui:inspector.slope}}：** 上面を片方のはしへ向かって低くします。{{ui:prop.slopeSide}}で低くするはしを選び、{{ui:prop.slopeEnd}}か{{ui:prop.slopeAngle}}でどれくらい低くするかを決め、{{ui:prop.slopeCurve}}で上面がまっすぐか（0）、上にふくらむか（0 より大きい）、下にへこむか（0 より小さい）を決めます。もう片方のはしはボディの高さのまま残ります（ただし{{ui:prop.slopeFrom}}を{{ui:slope.from.middle}}にした場合は、両はしが真ん中から均等に下がります）。{{ui:prop.sideDrop}}は 2 つの長い側面を下げ、真ん中はそのままの高さを保ちます。設定すると低いほうのはしの上にオレンジ色の点が現れ、高さと同じように上下にドラッグできます。長さ方向に下がっていく屋根やスロープ、斜めに切ったパイプのはしなどが作れます。
- **{{ui:inspector.narrow}}：** 上から見て、2 つの長い辺を片方のはしへ向かって左右均等にせまくし、そのはしが真ん中に来るようにします。{{ui:prop.narrowSide}}で細くなるはしを選び、{{ui:prop.narrowEnd}}でその幅（0 にするととがった先になります）、{{ui:prop.narrowStart}}で長さのどこから細くし始めるか（広いほうのはしが 0 %、真ん中が 50 %）、{{ui:prop.slopeCurve}}で辺がまっすぐか（0）、船首のように外へふくらむか（0 より大きい）、内へくびれるか（0 より小さい）を決めます。オレンジ色の点は細いはしの横に出て、左右に動かせます。{{ui:inspector.slope}}といっしょに使うと、下がりながら同時に細くなる船首や尾根の形が作れます。

![2 つの直方体。青は上面が手前へ下がり、オレンジは両端へ向かって細くなります。](shot:slope-and-narrow)

![オレンジ色のブロック、青いピン、穴のグループを 1 つのボディに切り抜いた例。マルチカラーをオンにすると、ピンは青のまま、ブロックはオレンジ色のままで、穴の内側の壁はブロックの色になります。](shot:group-multicolor)

テーパーとねじれは、ほとんどの基本シェイプで使えます。歯車、ねじ、ばね、Gridfinity、ヒンジ、角錐、曲がりパイプ、しずく型、ポート開口、ねじ頭用の穴（座ぐり・皿穴）、花びん、ロフト、ネームタグ、定規などの専用シェイプにはありません。これらは決まった寸法を持っていたり、角錐のように最初から独自の上端を持っていたりするためです。

![上面の半径と高さを変えた円錐。それぞれのとなりの小さな矢印で値をもどせ、下の 2 つのボタンでシェイプの初期値を保存したりリセットしたりできます。](shot:property-reset)

設定名の横にある小さな **i**（{{ui:inspector.showExplanation}}）は、その設定の説明を開き、もう一度押すと閉じます。説明は必要になるまで邪魔になりません。このガイドで設定の下の行や注記と書いてあるときは、この説明のことです。Gridfinity のビンでは、サイズ、壁、底、指かけを上に置き、残りは見出しをクリックして開くグループにまとめています：{{ui:gridfinity.sectionLip}}、{{ui:gridfinity.sectionLabels}}、{{ui:gridfinity.sectionOpenSides}}、{{ui:gridfinity.sectionOverhang}}。

{{ui:inspector.saveDefaults}}は、このシェイプで変えた内容（大きさ、シェイプの設定、色）を、これから新しく出す同じ種類のシェイプの最初の状態として保存します。たとえば円柱を緑にしてこのボタンを押すと、そのあと追加する円柱はどれも緑になります。ほかの種類のシェイプはそれぞれの色のままです。{{ui:inspector.resetDefaults}}を押すと、その種類のシェイプをアプリの最初の状態にもどします。独自の初期値が保存されている種類には、設定の{{ui:workspace.shapeDefaults}}に印がつきます。スタートページから新しく始めたデザインでもこの値が使われます。値はブラウザーに保存されます。

テーパーや傾きを付けた直方体、円柱、楕円、多角形、パイプ、リングは正確な形のまま保たれます。カプセル、星、ハート、三日月、扇形、ハニカム、窓枠、アリ溝、上下のエッジを丸めていない角丸直方体、まっすぐまたは丸みぞのローレット（面取りしたはしもいっしょに細くなります）も同じです。ふつうのシェイプと同じように面取りやフィレットが使え、STEP エクスポートでもそのまま書き出されます。ねじったシェイプも同じで、上に向かって断面が正確に回り、側面が下から上へきれいにねじれます。

{{ui:inspector.slope}}は、直方体、角丸直方体、円柱、楕円、多角形、パイプ、リング、くさび、かまぼこで使えます。くさびとかまぼこは奥行き方向に寝ているため、前か後ろにだけかたむきます。かたむけたボディも正確な形のまま保たれるので、ふつうのシェイプと同じように面取り、フィレット、STEP エクスポートが使えます。ただし、テーパー・ねじれ・傾きといっしょに使った場合や、真ん中からの勾配、下げた側面、切り取った円柱、低いほうのはしに上下の丸めを入れる十分なすき間が残らない角丸直方体は表示用のメッシュのままになります。

{{ui:inspector.narrow}}は、パイプとリング（横方向と縦方向で壁の厚さが変わってしまうため）をのぞく同じシェイプで使えます。細くした直方体や、細くしたり勾配を付けたりした（または両方の）くさび・かまぼこも、同じように正確な形のまま保たれます。それ以外の、細くした円柱・楕円・多角形・角丸直方体や、勾配と絞りを同時に使った直方体は、いまのところ表示用のメッシュだけになります。その場合、面取り、フィレット、STEP エクスポートは正確なボディではなくそのメッシュに対して働きます。

ドラッグするよりも数字を入力するほうが正確です。どの数字のらんにもふつうの数字を入力でき、長さはミリメートルで読まれます。幅、長さ、高さ、直径のらんにはパーセントも入力できます。たとえば幅 40 mm のところに「50 %」と打つと 20 mm になります。パーセントは単独かかっこの後ろ（「(40+10) %」）に書きます。「10+10 %」は 10.1 とも 11 とも読めるため受けつけません。1 割大きくしたいときは「110 %」または「10*1.1」と入力します。計算もできます。「15*3」「120-2*4」「(40+2)/2」と打つとそれぞれ 45、112、21 になり、* のかわりに x も使えます。長さは単位をつけて入力したり貼りつけたりもできます。「25 mm」「2.5 cm」「5/8 in」「1 ft 2 in」はそのらんの単位に換算され、「1 in + 3 mm」のように計算の中でも使えます。単位のない数字は、そのらんの単位として読まれます。プロパティパネルでも、選んだボディのまわりに表示される寸法らんでも、らんは入力した式を覚えています。値が式の結果と同じままであれば、あとからもういちどクリックしたときに数字ではなく式が表示されるので、「(140+2)/2」を「(40+6)/2」のようにその場で書き直せます。ハンドルでボディをドラッグしたり拡大縮小したりして値が変わると式と合わなくなるため、らんにはまた数字だけが表示されます。クリックした数字のらんでは、マウスホイールや [[↑]]・[[↓]] キーで値が 1 ステップずつ変わり、[[Shift]] を押しながらだと大きく、[[Alt]] を押しながらだと細かく変わります。大きさや位置のらんで [[Shift]] を押しながらにするとスナップグリッドの 1 ステップ分ずつ（グリッドがオフのときは 10 ステップ分ずつ）変わります。らんをクリックしなくても変えられます。「幅」などの名前のところでマウスのボタンを押したまま左右にドラッグすると、ドラッグに合わせて値が変わり、ホイールと同じようにキーも使えます。 設定の{{ui:workspace.measurement}}で{{ui:workspace.showFieldStepButtons}}をオンにすると、プロパティの数値欄やツールウィンドウのスライダーの横に − と + ボタンが表示されます（{{ui:workspace.simpleMode}}では常に表示）。1回のクリックで長さは 0.1 mm、角度や個数などの他の項目はそれぞれの1ステップ分だけ変わります。ボタンを押し続けると連続して増減し、1回の元に戻す操作で押し続けた分すべてが戻ります。[[Shift]]・[[Ctrl]]・[[Alt]]は矢印キーと同じように刻みを変えます。ツールのウィンドウでは、複数の選択肢の一つになっているボタンで矢印キーを押すと次の選択肢が選ばれ、ボディはその場から動きません。

### 色を選ぶ

ボディのプロパティにある{{ui:inspector.solid}}をクリックすると、{{ui:inspector.color}}というタイトルの色カードが開きます。いちばん上に、いまそのボディについている色の 16 進数コードが表示されています。ここをクリックして「#5EBDDB」（「5ebddb」や短い「#5bd」でもかまいません）のようなカラーコードを打ち込むか貼り付けて [[Enter]] を押すと、ボディがその色になります。複数のボディを選んでいるときは、すべてその色になります。[[Esc]] を押すともとの色のままになります。その下にはすぐ使えるパレットの色が並んでおり、どれかをクリックするとその色になってカードが閉じます。パレットや保存済み・最近使った色の見本にポインターを合わせると、クリックするまでボディを変更せずにビュー上でその色をプレビューできます。

{{ui:inspector.custom}}を押すとブラウザーのカラーピッカーが開き、好きな色を作れます。どんな機能があるかはブラウザーによってちがいますが、Chrome や Edge では色を選ぶ四角い画面、色相のスライダー、画面のどこからでも色を拾えるスポイト、そして HEX・RGB・HSL をとなりの矢印で切り替えられる数値らんが使えます。カラーピッカーを閉じるか、その外側をクリックするとその色が決まります。

そこで作った自分の色は、あとから{{ui:inspector.recentColors}}に最近使った 8 色まで並びます。{{ui:inspector.keptColors}}の行のピンを押すと、選んだ色をずっと残しておけます。専用の行に並んで新しい色に押し出されず、同じピンをもういちど押すと外せます。このブラウザーには 21 色まで残せます。ピンは自分で作った色用のもので、パレットの色はいつでも残っています。ちがう色のボディをいくつも選んでいるときや、「穴」を選んでいるときは、1 つの色として残すことはできません。

設定にある作業エリアの色には、色の四角、すぐ使える色の列、16 進数コードのらんだけのシンプルな専用ピッカーがあります。くわしくは[ビューと作業平面](chapter:view-and-workplane)を見てください。

## どこまで丸くする？辺の数

円柱、円錐、パイプ、楕円や穴のような丸いシェイプには、プロパティに{{ui:prop.sidesFollowSize}}スイッチと{{ui:prop.sides}}スライダーがあります。{{ui:shape.torus}}には、リングに沿った{{ui:prop.torusSides}}とチューブに沿った{{ui:prop.torusSteps}}の 2 つのスライダーがあります。そちらも自分で動かすまでは大きさに合わせて自動で変わるので、大きなトーラスでもカクカクした面が見えません。こうしている理由は、画面の表示や STL・3MF・OBJ のファイルでは、layerling が円をたくさんの小さな辺でできた多角形として描いているからです。辺が多いほどなめらかになりますが、そのぶん三角形の数もふえます。

![2つの円柱：オレンジは8面だけ、青はなめらかで、設定には「辺の数」のスライダーがあります。](shot:side-count)

{{ui:prop.torusTube}}は、上から見たときのチューブの太さを決めます。高さを変えるとチューブが上下につぶれたり伸びたりするだけなので、平らなリングにしても真ん中の穴は残ります。外側の大きさの半分にすると穴が閉じます。さらに太くしてチューブがリングより広くなると、外側は丸いまま、もと穴があった上下の位置にくぼみが残り、外側の大きさと同じ太さにすると球になります。ハンドルをドラッグするとチューブもいっしょに伸び縮みします。チューブの太さとトーラスの高さが同じときだけ、面取り・フィレット・STEP エクスポートで使える正確なボディのままになります。

{{ui:prop.torusAngle}}（1〜360°）はチューブの一部だけを残します。すき間は上から開き、左右へ同じだけ下に広がるので、180° では上が平らな下半分が残ります。底は必ず残るため、トーラスはプレートの上に置かれたままです。{{ui:prop.torusRingAngle}}は上から見て 12 時の位置から時計回りにリングの一部だけを残し、両はしは平らに切られます。二つの角度は組み合わせられます。{{ui:prop.torusHollow}}をオンにすると浮き輪のようにチューブが中空になり、{{ui:prop.torusWall}}で壁の厚さを決めます（最初は 1 mm。チューブが中空でないときはグレー）。

**辺の数が大切になるところ**

- **スライサー用にエクスポートするとき**（STL、3MF、OBJ）。辺が少ない円柱は、スライサーでも多角形のまま読みこまれます。
- **ボディと穴を組み合わせるとき。** 辺が少ない穴で切り抜くと、できあがりのパーツの穴も角ばった形になります。ねじの穴も同じです。
- **画面の表示で。** とても細かいシェイプがたくさんあると、エディターの動きがおそくなります。

**辺の数が関係ないところ**

- **STEP でエクスポートするとき。** 多角形ではなく、本物の丸い形として書き出します。
- **面取りやフィレットを付けるとき**（{{ui:editor.tool.chamfer}}、{{ui:editor.tool.fillet}}）で、シェイプが丸いままのとき。辺の数を自分で決めていないとき、そのシェイプの初期値以上あるとき、または多角形と本当の円とのずれが {{value:EXACT_ROUND_TOLERANCE}} mm 以下のときに丸いままになります。初期値は、円柱・楕円・パイプ・円錐が {{value:ROUND_FROM_SIDES}} 辺、{{ui:shape.roundRoof}}が {{value:ROUND_FROM_ROOF_SIDES}} 辺、{{ui:shape.sphere}}が {{value:ROUND_FROM_SPHERE_STEPS}} 分割、{{ui:shape.halfSphere}}と{{ui:shape.paraboloid}}が {{value:ROUND_FROM_HALF_SPHERE_STEPS}} 分割、{{ui:shape.torus}}がリング {{value:ROUND_FROM_TORUS_SIDES}} 辺・チューブ {{value:ROUND_FROM_TORUS_STEPS}} 分割、丸い{{ui:shape.bentTube}}は{{ui:prop.quality}}が {{value:ROUND_FROM_BENT_TUBE_QUALITY}} です。
- **ねじ、ばね、はすば歯車、やまば歯車のとき。** エッジのツールと STEP エクスポートは正確なボディを使います。{{ui:prop.quality}}は画面にどれくらい細かく描くかだけを決めます。

**辺の数がまた大切になるところ**

- **辺が少ないシェイプに面取りやフィレットを付けるとき。** 辺の数を初期値より少なくすると、エッジのツールは画面に描かれているそのままの形を使います。たとえば 6 辺の円柱は六角柱のままで、フィレットはその 6 本の角に沿ってかかります。これを使うと、角を丸めたナット用のくぼみなどが作れます。丸い形のままにしたいときは、{{ui:prop.sidesFollowSize}}をオンのままにしておきます。

**使い方の目安**

- **{{ui:prop.sidesFollowSize}}はオンのままにする。** こうしておくと、layerling が直径から辺の数を決めて、本当の円とのずれが {{value:ROUND_DEVIATION_TOLERANCE}} mm 以内（プリンターの細かさよりずっと小さい値）になるようにします。小さいシェイプでも少なくとも {{value:MIN_AUTOMATIC_SIDES}} 辺になり、大きいシェイプではもっと多くなります。
- **辺を減らす**のは、わざと多角形にしたいとき（それには{{ui:shape.polygon}}もあります）や、丸いシェイプがとても多くてエディターがおそくなったときです。
- **辺を増やす**ことは、ほとんど必要ありません。とても大きな丸いパーツで、STL の中に角ばった線が見えてしまうときだけです。
- **エッジを加工したり STEP として渡したりするだけのパーツでは、** 辺の数は気にしなくて大丈夫です。

## ハンドルで操作する

設定パネルのほかに、シェイプそのものにもハンドルが付いています。

- **角と辺のハンドル**でシェイプを大きくしたり小さくしたりします。反対側のはしをこえてドラッグすると、そのはしの反対側にシェイプが伸びていきます。上面のハンドルも同じように底より下へ伸ばせます。角をドラッグしながら [[Shift]] を押すと、幅・奥行き・高さの比率を保ったままいっしょに大きさが変わります。[[Alt]] を押しながらだと、反対側の角ではなく中心から広がります。キーボードがないときやキーを押し続けたくないときは、プロパティの上にある{{ui:inspector.keepProportions}}をオンにしてください。そうすると角のハンドルがいつも比率を保ち、幅・奥行き・高さのどれか 1 つに数字を入れるとほかの 2 つも同じ割合で変わります。この設定は覚えられます。オンにすると、辺の中央のハンドルと上面のハンドルでも、ほかの2つの寸法が一緒に変わります。
- プロパティで{{ui:inspector.growFromCenter}}をオンにすると、スライダー、マウスホイール、入力した数値、ハンドルのどれでサイズを変えても、[[Alt]]を押さずに形の中心が動きません。この設定は記憶されます。
- シェイプの**上にある青い矢印**は、持ち上げたり下げたりします。最初から [[Alt]] を押しながらドラッグすると、離したところにコピーが作られるので、上に積み重ねられます。**上面のハンドル**は高さを変えます。下面の中央にもハンドルがあり、上面をそのままにして底を動かします。薄いボディや真上から見たときなど、置く場所がないときは表示されません。1 つの長さだけを変えるハンドルには、曲がった矢印と同じようにその軸の色がついています（辺の真ん中が幅＝赤・奥行き＝緑、上面が高さ＝青）。2 つの長さを同時に変える角のハンドルは白のままです。
- 上に出る赤と緑の**移動矢印**は、X 方向だけ、または Y 方向だけにシェイプを動かします。低い角度からプレートを見ていてふつうのドラッグだと遠くへ飛んでしまいそうなときでも、その線に沿ってマウスについてきます。ふつうのドラッグと同じようにほかのシェイプにスナップし、動かしたあとで移動したきょりをクリックして正確な数字を入力できます。青い矢印と同じように、最初から [[Alt]] を押しながら動かすと元のシェイプはそのまま残り、コピーだけが動きます（[[Alt]] を押したままにするとスナップせず自由に動かせます）。じゃまなときは、設定で{{ui:workspace.showSlideArrows}}をオフにできます。
- 上の面のまん中が画面から外れるほど近くまでズームすると、この 2 本の矢印と青い矢印もいっしょについてきます。まだ見えている部分の上に 3 本まとまって出るので、ズームアウトしなくてもシェイプを動かせます。サイズのハンドルと回転の矢印は、もとの場所のままです。
- **曲がった矢印**で回転させます。最初から [[Alt]] を押しながらドラッグすると、元のシェイプはそのまま残り、コピーだけが回転するので、棒とそのコピーを 90° 回して十字を作れます。
- シェイプの横にある**数字**はサイズを表しています。クリックすると入力らんが開き、好きな数字を打ち込めます。[[Enter]] で確定すると、ドラッグしたときと同じように数字と反対側のはしを基準にして広がります。[[Alt]]+[[Enter]] で確定すると真ん中を中心に広がるので、ほかのシェイプとそろえてあった位置がずれません。プロパティの{{ui:inspector.keepProportions}}にチェックが入っているか、[[Shift]]+[[Enter]] を押すと、ほかの 2 つのサイズも同じ割合で変わります。[[Alt]] を押さないときは底の位置が動かず上に向かって高さが伸び、[[Alt]]+[[Enter]] を使うと上下方向も真ん中が動かないので、パイプを横に貫く穴のように横向きに置いたシェイプでも中心がずれません。右側にあるプロパティの入力らんは、キーを押さなくても横方向の真ん中が動かず、[[Alt]]+[[Enter]] を使うと上下方向も真ん中が動きません。直前にシェイプそのもののサイズハンドルやサイズの数字を使っていたときは、ここでもその反対側の位置が動きません。そちらでも [[Shift]]+[[Enter]] でほかの 2 つのサイズが合わせて変わります。横に寝かせた円柱、パイプ、円錐、楕円などの丸い形状の直径は、これらの欄ではキーなしで軸を中心に変わります。プレートに載っている場合は、プレート上に留まります。[[Tab]] を押すと数字を決めて次のらん（幅、奥行き、高さ）へ進み、[[Shift]]+[[Tab]] で前のらんにもどります。クリックしたプロパティのらんでは、マウスホイールでも値を変えられます。1 目盛りで 1 単位ずつ、[[Shift]] を押しながらだと 10 倍（大きさや位置のらんならスナップグリッドの 1 歩分）、[[Ctrl]] で 10 分の 1、[[Alt]] で 100 分の 1 ずつ変わります。クリックしていないらんでは、ホイールはパネルのスクロールに使われます。
- ハンドルをつかんでいる間は、マウスホイールはズームせず、シェイプを少し大きく・小さくします。1 目盛りで 0.01 mm、[[Shift]] を押しながらだと 0.1 mm です。曲がった矢印は 1 目盛りで 0.1° 回り、ドラッグしているボディは動いている向きに 1 歩進みます。ホイールで加えた分は、離すまで残ります。この刻みは設定の {{ui:workspace.measurement}} で変えられます。長さの入力らん用の決まった刻みもそこで設定できます。
- **角のハンドルをクリック**（ドラッグせずに）すると、幅と奥行きの両方が同時に開きます。1 つ目を打ち込んで [[Tab]] で 2 つ目に移り、[[Enter]] で両方を決めます。[[Esc]] でキャンセルします。
- ハンドルや数字にポインターを合わせたり、ドラッグしたり、数字を打ち込んだりしているあいだは、右側のプロパティでそれに対応するらんにオレンジ色の枠がつくので、どの値を変えているかすぐわかります。そのらんがあるカードがたたまれていれば、カードのタイトルに枠がつきます。ハンドルをつかんだり数字を開いたりすると、パネルはそのらんまでスクロールしますが、キーボードの操作はシェイプ側に残ります。上のハンドルや辺のハンドル、または X や Y の矢印を（ドラッグせずに）クリックすると、対応するらんの数字が選ばれた状態になり、[[↑]] と [[↓]] の矢印キーで値を変えられます（マウスホイールと同じく、[[Shift]]・[[Ctrl]]・[[Alt]] で変わり方の大きさを変えられます）。[[Esc]] を押すかビューの中をクリックすると、キーボード操作がシェイプにもどります。丸み、傾斜、幅の絞りを決めるボディ上の点も、同じようにそれぞれの欄につながります。

![選択した直方体のハンドル：角と辺、上の矢印、天面の赤と緑の矢印、曲がった矢印、形の横の数値。](shot:handles)

たとえば{{ui:editor.tool.layFlat}}で横向きに寝かせるなど、シェイプを直角（90° ごと）に回したあとは、プロパティのらんの名前もそれぞれの長さがいま向いている方向に合わせて変わります。上に向かうのが{{ui:prop.height}}、X 方向に沿うのが{{ui:prop.width}}、Y 方向に沿うのが{{ui:prop.length}}です。皿穴の頭の直径のように特別な名前が付いているらんは、その名前のまま残ります。そのため、横に寝かせたシェイプに高さを入力すると、たて方向の大きさが変わり、底の面はプレートについたままになります。プレートや水平な作業平面に横向きに置いたシェイプでは、ハンドルもまっすぐ立つので、上のハンドルは上へ伸ばし、下のハンドルは（シェイプのもとのどの向きだったかに関係なく）作業平面に沿った長さを変えます。それ以外の半端な角度にかたむいたシェイプでは、入力らんにはシェイプ自身のサイズが表示され、その下にそのことを知らせるメモが出ます。メモの下には空間の中での全体の大きさも表示されるので、かたむいたシェイプが実際にはどれくらいの高さになっているかを読めます（見るだけで変えることはできません）。

ハンドルでは、プレートの大きさまで（少なくとも幅と奥行き 220 mm まで）シェイプを引き伸ばせます。プロパティに数字を打てばそれ以上にもでき、そこまで大きくしたシェイプをもういちどハンドルでつかんでも、もとの大きさに縮みもどることはありません。シェイプごとの自分用の上限は、設定の{{ui:workspace.shapeDefaults}}にある{{ui:workspace.customLimit}}で決められます。

## キーボードで動かす

マウスを使わずにキーボードでも動かせます。矢印キーを押すと、選んだものがスナップの間かく 1 歩分（グリッドがオフのときは 0.01 mm）ずつ動き、[[Shift]] を押しながらだと 5 歩分、設定の{{ui:workspace.workplane}}で{{ui:workspace.gridMajorEvery}}を{{ui:workspace.gridMajorSteps|10}}にしてあるときは 10 歩分（Tinkercad と同じく次の濃い線まで）動きます。[[Alt]] を押しながらだと 1 歩の 5 分の 1 だけ動きます。動く向きは画面の見え方に合わせているので、プレートを回したあとでも [[→]] は画面の右へ、[[↑]] は画面の奥へと動きます。シェイプを画面の外へ押し出すと、カメラもいっしょについてきます。**[[Ctrl]]+[[↑]] と [[Ctrl]]+[[↓]] で選択したシェイプを上げ下げできます**（作業平面に垂直な向き。ベースプレート上では真上・真下）。見え方には左右されません。

回転させたりかたむけたりしたシェイプも、このときはグリッドに沿って動きます。かわりに [[J]] を押したままにすると、シェイプ自身の軸に沿って動きます。矢印キーがその辺の向きに沿って動き、かたむいたシェイプなら斜面を上り下りし、[[J]]+[[Ctrl]]+[[↑]] でシェイプ自身の「上」へ動きます。[[Ctrl]]+[[J]] はブラウザーのダウンロード一覧を開いてしまうので、[[Ctrl]] より先に [[J]] を押してください。[[J]] はマウスでドラッグしているときや、赤・緑・上下のハンドルを動かすときにも使え、押した瞬間にハンドルがシェイプの向きに変わります。そのときピンク色のガイド線は、同じ向きに回転したシェイプと基準点にだけそろいます。回転をメッシュの中に焼きこんだパーツは、回転していないものとして数えます。設定の{{ui:workspace.controls}}で{{ui:workspace.moveAlongShapeAxes}}をオンにすると、シェイプ自身の軸に沿って動くのがふつうになり、[[J]] を押しているときだけグリッドに沿って動きます。{{ui:workspace.showShapeWorkplaneWhileMoving}}をオンにすると、そうやって動かしているあいだ、シェイプに合わせた作業平面をガイドとして表示します。

連続して矢印キーを押した動きは履歴の中で 1 つのステップにまとまります。前のキーから 1.5 秒以内に次のキーを押しているあいだは、「元に戻す」で 1 回ずつではなくその一連の移動まとめてもどせます。[[R]] で 45°、[[Shift]]+[[R]] で 22.5° 回転し、[[D]] で選んだものを作業平面の上に下ろします。

スナップの間かくはエディターの右下にあり、いつでも変えられます。

## コピーと複製

{{ui:editor.tool.copy}}、{{ui:editor.tool.paste}}、{{ui:editor.tool.duplicate}}はリボン（{{ui:editor.group.clipboard}}）にあります。[[Ctrl]]+[[D]] で選んだものを複製します。layerling はコピーを最後にどう動かしたか、どう回したかを覚えていて、次に複製したときにも同じだけ動かしたり回したりします。これを使うと、キーを数回押すだけで一列に並んだ穴や階段が作れます。いくつかのパーツをまとめても使えます。1 段まるごと複製してコピーを上に持ち上げると、あとは [[Ctrl]]+[[D]] を押すたびに同じきょりで次の段が積み上がります。きまった並び方を一気にするにはパターン機能もあります。くわしくは[選択と並べ方](chapter:select-and-arrange)を見てください。コピーの大きさを変えたときは、Tinkercad と同じように、そのあとのコピーも同じ割合でどんどん大きくなったり小さくなったりします。自分で名前を付けたシェイプを複製すると、「ホルダー（コピー）」「ホルダー（コピー 2）」のように元の名前に続く名前がつくので、オブジェクト一覧が見やすくなります。layerling が自動で付けた名前のまま（「直方体」など）のシェイプは、そのままの名前になります。 コピーを移動と回転の両方で動かすと、以降のコピーはそれぞれ自分の回転を基準に同じ動きをするので、コピーは直線ではなく円周上に並びます。[[Alt]] を押しながらドラッグして作ったコピーでも同じです。続けて [[Ctrl]]+[[D]] を押すたびに、その移動や回転が繰り返されます。

> **ヒント：** シェイプが思うような大きさになってくれないときは、新しいシェイプの上限にひっかかっていることが多いです。設定の{{ui:workspace.shapeDefaults}}で、それぞれのシェイプが最初の大きさいくつで出て、最大どこまで大きくできるかを決められます。

## カスタムシェイプ

何度もくり返し使うホルダー、持ち手、ベースプレートなどは{{ui:myShapes.title}}に入れておけます。シェイプライブラリのいちばん上、{{ui:library.section.basic}}の上にあり、矢印でたためます。

1. 1 つまたは複数のボディ、穴、グループ（読みこんだモデルが入っていてもかまいません）を選びます。
2. シェイプライブラリを開いて{{ui:myShapes.saveSelection}}をクリックします。名前を打ち込んで{{ui:common.save}}で決定します。
3. どのデザインでも、そのタイルをクリックするとほかのシェイプと同じように入れられます。タイルを作業平面へ直接ドラッグして、離した場所に置くこともできます。ほかのシェイプと同じようにマウスポインターについてきて、ほかのボディの面の上にも乗り、クリックで置かれます。[[Esc]] でやめられます。

複数のボディを保存したときは、たがいの位置関係を保ったままいっしょに出てきて、1 つずつ別々に選ぶこともできます。保存したボディにくっつけてあった[メモ](chapter:measuring-and-notes)もいっしょに保存され、入れたときには閉じた状態でそのボディにくっついて出てきます。どこにもくっついていないメモや基準点は元のデザインに残ります。タイルのえんぴつアイコンで名前を変えられ、ゴミ箱アイコンで確認のあとに削除できます。すでにデザインに入れてあったシェイプはそのまま残ります。

{{ui:myShapes.title}}はデザインとは別にこのブラウザーの中に保存されるので、次に開いたときも残っています。スタートページの{{ui:dashboard.backupAll}}を使うとデザインといっしょにバックアップでき、そのバックアップを開くと両方とももどせます。シェイプだけを別のブラウザーへ持って行きたいときは、{{ui:myShapes.backup}}（下向きの矢印）で ZIP ファイルとして保存し、向こうのブラウザーで{{ui:myShapes.load}}（上向きの矢印）から読みこみます。{{ui:myShapes.load}}には 1 つの `.lyl` デザインファイルもそのまま読みこめ、1 つずつシェイプになります。同じフォルダーに同じ名前のシェイプがすでにあるときは、二重には追加されません。

シェイプライブラリの検索らんに入力すると、フォルダーの中にあるものも含めてカスタムシェイプも名前で探せ、ライブラリにもとからあるシェイプより上に表示されます。フォルダーボタンのとなりにある矢印と「A–Z」のボタン（A から Z へ並べ替えるボタン）を押すと、保存した日ではなく名前順に並びます。もういちど押すともとの順番にもどり、ブラウザーがその選び方を覚えておきます。

### フォルダー

カスタムシェイプが増えてきたら、フォルダーに分けると整理しやすくなります。{{ui:myShapes.saveSelection}}のとなりにある{{ui:myShapes.newFolder}}（プラスのついたフォルダー）を押すと名前を聞かれ、いちばん上にフォルダーができます。フォルダーの上にあるプラスのついたフォルダー{{ui:myShapes.newSubfolder}}を押すと、その中に新しいフォルダーを作れます。フォルダーは 3 段まで深くでき、3 段目のフォルダーにはシェイプは入れられますが、その中にさらにフォルダーは作れません。フォルダーは、どのフォルダーにも入っていないシェイプより上に名前順で並び、矢印で開いたり閉じたりできます。フォルダーの横の数字は、その中とその中のフォルダーに入っているシェイプの合計です。保存するときに名前のとなりの一覧からフォルダーを選びます。{{ui:myShapes.noFolder}}にすると、いちばん上のまま保存されます。

タイルの上にある矢印つきのフォルダーアイコンを押すと、そのシェイプを別のフォルダーへ移したり、{{ui:myShapes.noFolder}}で外へ出したりできます。フォルダーのえんぴつで名前を変えられ、ゴミ箱で確認のあとに中のフォルダーやシェイプもいっしょに削除できます。フォルダーそのものを移動することはできないので、置きたい場所に新しいフォルダーを作ってシェイプを移してください。バックアップにはフォルダーも残り、読みこむとシェイプももとの場所にもどります。

### サーバー上のカスタムシェイプ

[サーバーでの共有保存](chapter:files-and-saving)をオンにしていると、このらんに{{ui:myShapes.onServer}}と{{ui:myShapes.inBrowser}}の 2 つのグループが表示されます。保存するときにどちらに置くかを選べ、最初はサーバーが選ばれています。サーバー上では `Custom shapes` というフォルダーの中に画像付きの 1 つの `.lyl` ファイルとして保存され、そのサーバーにつながるどのパソコンやタブレットからでも使えます。そこでのフォルダーは `Custom shapes` の中のフォルダーになります。サーバー側とブラウザー側でそれぞれ別々のフォルダーがあり、シェイプはその側のフォルダーのあいだで動かせます。ブラウザー側のタイルにある雲のアイコンを押すとそのシェイプをサーバーへ移せ、二重には保存されなくなります。

スタートページにも `Custom shapes` フォルダーが表示されます。そこからふつうのデザインと同じようにシェイプを開いて直すことができ、サーバー上のほかのデザインと同じように自動で保存されます。次に出したときからは新しい形になります。サーバーの保存場所には独自のログインがないので、そのサーバーにアクセスできる全員が同じシェイプを見ることになりますが、手前のサインイン機能でユーザーごとに専用のフォルダーが割り当てられている場合は別です（[オフラインとインストール](chapter:offline-and-install)を見てください）。

### 選択から新しいデザイン

= {{ui:dashboard.createDesign}}は現在のデザインを保存したまま新しい空のデザインを開きます。選択状態で[[Shift]]または[[Ctrl]]を押しながらクリックすると、選択した部品を新しいデザインへ持っていきます。

選択したパーツをカスタムシェイプではなく独立したデザインにしたい場合は、右クリックメニュー、オブジェクト一覧のタイトルバー、またはコマンド検索（[[Ctrl+K]]）から {{ui:newFromSelection.command}} を選ぶか、[[Shift]] または [[Ctrl]] を押しながらタイトル行やフォーカスモードのプラスボタンをクリックします。名前を入力して確定すると、選択したボディだけをそのままの位置・グループ・フォルダー・作業環境設定・グリッド・現在の視点とともに含む新しいデザインが、添付ファイルやメモ・基準点なしの新しい履歴で作成されます。ウィンドウ内の2つのオプションで次の動作を選べます。{{ui:newFromSelection.openRightAway}} は現在のデザインを保存して新しいデザインを同じタブで開き（プラスボタンから開いた場合は最初からオン）、{{ui:newFromSelection.removeFromCurrent}} は新しいデザインの保存後にコピーしたボディを1回の元に戻す操作で現在のデザインから削除します。両方オフのときは、開いているデザインは変わらず、新しいデザインは通常の保存先に作られます。

## 円柱に巻き付ける

コップや缶、パイプに模様やロゴ、文字を付けたいときは、まず読みこんだ SVG やテキストなどを使って、上から見たときにそのまま読める向きでプレートの上に平らに置きます。そのあと、シェイプの設定の{{ui:inspector.wrapCylinder}}で円柱に巻き付けます。

1. {{ui:inspector.wrapCylinder}}を開き、コップの外径など円柱の壁の{{ui:inspector.wrapDiameter}}を入力します。63.5 のように 0.1 mm 単位の数字も使えます。
2. {{ui:inspector.wrapApply}}をクリックします。左から右へ並んでいたものが円柱のまわりを回るようになり、奥の辺が上になって、厚みは壁から外側へ出ます。
3. 巻き付けたシェイプと円柱の両方を選び、左右と前後の真ん中をそろえます。巻き付けたシェイプの真ん中が円柱の中心軸になっているので、ちょうど壁の表面にぴったり乗ります。

どのボディでも巻き付けられます。ライブラリにあるシェイプも大丈夫です。たとえば丸い塔の壁に付けたいかまぼこ（丸屋根）なら、丸い上が奥側になるようにして、壁に付けたい見た目のままプレートに平らに置いておきます。

ほりこみたいときは{{ui:inspector.wrapInward}}をオンにします。すると厚みが壁の内側へ向かいます。そのシェイプを「穴」にして真ん中をそろえ、円柱とグループ化してください。

形が平らな板ではなく、背の高い縦長のボディですか？ {{ui:inspector.wrapStanding}} をオンにします。高さは壁の上でも高さのままで、左から右へは引き続き円柱の周りになり、奥行きが厚みになるので、手前の面が壁から出ます。オフのときは、layerling はボディを平らな板として扱い、高さが厚みになります。

形状をリングや帯のようにちょうど一周させたいときは、{{ui:inspector.wrapFullCircle}} をオンにします。layerling が形状の長さから直径を決め、両端がつながって閉じたリングになります。直径を手で入力すると、そこに髪の毛ほどのすき間が残ります。

複数のシェイプをまとめて巻きつけることもできます。たとえばリトフェインの色の層や看板の文字です。すべて選択して {{ui:inspector.wrapCylinder}} を開いてください。共通の軸のまわりに巻かれ、それぞれの色、位置、壁からの距離は保たれます。元に戻すと、すべて平らに戻ります。バンドルは先に解除してください。

![まとめて巻きつけたハート、星、六角形：1 つの円柱の壁に並び、それぞれの色のままです。](shot:wrap-together)

カードを開いている間は、透明な青い円柱が直径と、形が立つ場所（形の後ろ）を示します。スライダーとスイッチに合わせて動きます。目安として表示されるだけで、モデルの一部にはなりません。

一度巻き付けたシェイプは巻き付いた状態のメッシュになっているので、もういちど巻き付けることはできません。やり直したいときは元に戻すか、平らなもとのシェイプを別の直径で巻き直してください。

できあがりは読みこんだモデルと同じメッシュになり、シェイプ独自の設定はなくなるので、大きさなどをすべて決めてから最後に巻き付けてください。「元に戻す」を押すとシェイプはまた平らにもどるので、別の直径にしたいときはまず元に戻してから巻き直します。円柱を 1 周するより長くは巻き付けられません。長すぎるときは、おさまるいちばん小さい直径を layerling が教えてくれます。

## 表面テクスチャ

持ちやすくしたり見た目をよくしたりするために、ボディにみぞ、ローレット、ハニカム、つぶなどを付けたいときは、シェイプの設定で{{ui:inspector.surfaceTexture}}を開きます。上の{{ui:editor.section.surface}}グループにある{{ui:inspector.surfaceTexture}}ボタンも同じ働きをします。選んだボディのカードを開いたり閉じたりでき、カードが開いているあいだボタンが明るく光ります。ほかのカードとちがって開いたままには記憶されないので、別のボディを選んだり何も選ばなかったりすると閉じます。

![{{ui:inspector.surfaceTexture}}](shot:tool-surface-texture)

![表面テクスチャを付けた 2 つの円柱。ハニカムとローレットです。](shot:surface-texture)

Z方向に層として積み重ねたコピー（格子やリングの積み重ねなど）は表面テクスチャではありません。{{ui:editor.tool.array}} の {{ui:array.layers}} で作ります。

1. {{ui:inspector.surfacePattern}}、{{ui:inspector.surfaceSpacing}}、{{ui:inspector.surfaceDepth}}を選びます。{{ui:inspector.surfaceDirection}}ではボディの内側へへこませるか、外側へ出っ張らせるかを決めます。{{ui:surfaceTexture.bumps}}を選んだときは、{{ui:inspector.surfaceBumpShape}}で{{ui:surfaceTexture.bumpDome}}、{{ui:surfaceTexture.bumpCone}}、{{ui:surfaceTexture.bumpSoft}}、{{ui:surfaceTexture.bumpFlat}}から選べます。{{ui:inspector.surfaceBumpGrid}}では、1 行おきに半ぶんずらす{{ui:surfaceTexture.bumpGridStaggered}}か、そろえて並べる{{ui:surfaceTexture.bumpGridStraight}}を選べます。 一覧では模様がグループに分かれています：{{ui:inspector.surfacePatternGroupGrip}}、{{ui:inspector.surfacePatternGroupGeometric}}、{{ui:inspector.surfacePatternGroupFabric}}、{{ui:inspector.surfacePatternGroupMaterial}}、{{ui:inspector.surfacePatternGroupBuilding}}、{{ui:inspector.surfacePatternGroupOwn}}。
2. {{ui:inspector.surfaceProjection}}では、コップやツマミ、持ち手のような丸いボディには{{ui:surfaceTexture.cylinder}}を選びます。模様が{{ui:inspector.surfaceAxis}}のまわりを一周し、1 周にぴったり整数個のみぞやセルが並ぶように間かくが少しだけ調整されるので、つなぎ目なくきれいにつながります。丸くないボディには{{ui:surfaceTexture.allRound}}が合い、上から見るふたやプレートには{{ui:surfaceTexture.flatProjection}}が合います。{{ui:surfaceTexture.auto}}のままにしておくと layerling が自動で選びます。丸いボディや直方体のようにまっすぐ立った角ばったボディには{{ui:surfaceTexture.cylinder}}（模様が輪郭に沿って角を切れ目なく回り、出っ張る模様も角に合わせて曲がります）を、そのほかの角ばったボディには{{ui:surfaceTexture.allRound}}を使います。直方体でも、レンガ、木組みの壁、石がき、四角、三角、木の皮、木目、ひびの模様には{{ui:surfaceTexture.allRound}}が使われます。球や、どの方向にも丸いボディでは、軸のまわりに巻いた模様は上に行くほど押しつぶされ、頂上で星形に集まります。{{ui:surfaceTexture.honeycomb}}、{{ui:surfaceTexture.bumps}}、{{ui:surfaceTexture.cells}}、{{ui:surfaceTexture.hammered}}、{{ui:surfaceTexture.topographic}} には {{ui:surfaceTexture.even}} があり、球や同様のドーム状のボディでは {{ui:surfaceTexture.auto}} がこれを自動で選びます。模様を表面そのものに均等に配置するので、上でも中央と同じ大きさになります。{{ui:inspector.surfaceTopFree}} を 0 にすると、いちばん上まで届きます。
3. {{ui:inspector.surfaceApply}}をクリックします。大きなボディでは数秒かかりますが、そのあいだも作業を続けられます。

カードは最後に作ったテクスチャを覚えています。次のボディを選んだときも同じ模様とすべての設定から始まるので、{{ui:inspector.surfaceApply}}を 1 回クリックするだけで同じテクスチャを付けられます。ただし、選んだ面、描いた範囲、補助ボディはそのボディ専用のものなので引き継がれません。この記憶はエディターを閉じるか読みこみ直すまで続き、そのあとはまたふつうの初期設定にもどります。

テクスチャをずっと使いたいとき、たとえば 1:87 の建物にいつも使うレンガなどは、カードで設定してその下の {{ui:inspector.saveDefaults}} をクリックします。以後、テクスチャのないボディはすべてそのパターンとすべての設定で始まります。新しいデザインでも、再読み込み後も同じで、このブラウザーに保存されます。途中で作ったテクスチャは、エディターを閉じるまでそちらが優先です。{{ui:inspector.resetDefaults}} で通常の設定に戻ります。

すでにテクスチャのあるボディに別のボディのテクスチャを付けるには、書式のコピーと同じように、欲しいテクスチャのボディを選んで{{ui:inspector.surfaceCopy}}をクリックし、次に別のボディを選んで{{ui:inspector.surfacePaste}}をクリックします。そのテクスチャはコピーした模様とすべての設定ですぐに作り直され、元のテクスチャがあった面や領域に付きます。ほかのテクスチャグループはそのまま残ります。テクスチャのないボディは貼り付け不要です。コピーしたテクスチャで始まり、{{ui:inspector.surfaceApply}}で作れます。元に戻すと貼り付けたテクスチャは取り消されます。

カードを使わずにもっと早く：テクスチャを使いたいボディを選んで [[Alt+C]] を押し、次にほかのボディを1つ以上選んで [[Alt+V]] を押します。それぞれにコピーしたテクスチャが付きます。テクスチャのあるボディは元のテクスチャの場所を保ち、テクスチャのないボディには全体に付きます。どちらも右クリックメニューとコマンド検索にもあり、コマンド検索では自分のキーに割り当てられます。元に戻すを1回押すと貼り付け全体が戻ります。[[Alt+X]] は、カードの **テクスチャを外す** と同じく、選択したボディからテクスチャを外します。右クリックメニューにもあります。

たとえば直方体の上面だけなど、いくつかの面だけに模様を付けたいときは、{{ui:inspector.surfaceFacesPick}}をクリックしてから、画面上で上面・底面・側面などの面をクリックします。1 つの面はボディのくっきりした角までで区切られており、円柱なら側面が 1 つの面、上面と底面がそれぞれ 1 つの面です。選んだ面は明るく光り、もういちどクリックすると外れ、{{ui:inspector.surfaceFacesClear}}を押すとまたボディ全体に模様が付きます。選び終わったあとでも、{{ui:inspector.surfaceFacesShow}}を押すと、いま表示している模様グループで選んだ面を何も変えずにもういちど光らせて確かめられます（1 つのボディにいくつかの模様を付けるときに便利です）。模様が付くのは選んだ面だけで、ほかの面はそのままで三角形の数も少ないまま保たれます。上面や底面では模様は平らに並び、丸い上面ではみぞ・ロープ・編み目が木の年輪のように真ん中を中心に輪になって並びます。{{ui:inspector.surfaceFaceTurn}}は上面や底面の模様を回転させます。0° で手前の辺に沿った列になり、90° で横の辺に沿います。{{ui:inspector.surfaceCapStyle}}はそこでのみぞ・ロープ・編み目を「列」にするか「輪」にするか切り替えます（角ばったボディでは輪はその輪郭に沿います）。{{ui:inspector.surfaceCapEdge}}は側面と模様の付いた上面・底面との境目をどうするかを決めます。{{ui:surfaceTexture.edgeSharp}}は両方を角のところで止めます。{{ui:surfaceTexture.edgeOver}}にすると側面の模様が角を曲がって上面全体に入りこみ、ロープ・編み目・横向きのみぞは輪として続き、たて向きや斜めのみぞは真ん中近くへ向かう放射線として続きます。{{ui:surfaceTexture.edgeFold}}は同じことをふちだけに行い、その内側には{{ui:inspector.surfaceCapStyle}}で決めた上面の模様が入ります。{{ui:surfaceTexture.edgeBead}}は、ほかの模様でもボディのまわりを一周するものならほとんどの場合、角のまわりにふちどり（ひも、編み目の鎖、丸いふちなど）を入れます。小さな丸め（フィレット）も面の区切りになります。ふちを丸くしたコップでは、外側、丸めた部分、飲み口、内側、底がそれぞれ別々の面になるので、外側をクリックすると外側だけを選べます。ボディの 4 分の 1 くらい以上の大きな丸みは、球が 1 つの面であるのと同じようにその面の一部になります。面を選んだときは、{{ui:inspector.surfaceOutside}}と{{ui:inspector.surfaceInside}}は働きません。選んだ面は青く光りますが、青や青緑のボディ（読みこんだばかりのモデルの色など）では見分けやすいようにオレンジ色に光ります。

側面にレンガ、上面にローレットなど、1 つのボディにいくつかの模様を付けたいときは模様グループを使います。最初のグループのとなりにある{{ui:inspector.surfaceLayerAddShort}}を押すと新しいグループが足され、すぐに面を選ぶモードになるので、その模様を付けたい面をクリックします。2 つ目以降の模様グループは自分が選んだ面だけに付き、1 つ目のグループは残りのすべての面に付きます。タブには 1 回に 1 つの模様グループが番号・模様・設定といっしょに表示され、{{ui:inspector.surfaceLayerRemove}}で消せます。すべての模様グループはテクスチャの下にあるもとのボディにまとめて作られるので、1 つを直したりテクスチャを外したりするやり方は模様が 1 つのときと同じです。文字の模様グループは面を選ぶ必要がなく、指定した場所にそのまま置かれます。

たとえばふたの上に丸いローレットを少しだけ付けるなど、1 つの面の一部だけに模様を付けたいときは、{{ui:inspector.surfaceRegionDraw}}をクリックし、画面上の面を押したままその場所をぐるっと囲むように描きます。すると描いた線の中だけに模様が付き、面の残りの部分はなめらかなまま残ります。ボディの外側を押したときは、ふつうどおりビューを回せます。{{ui:inspector.surfaceRegionAgain}}で描き直し、{{ui:inspector.surfaceRegionClear}}で消せます。どの模様グループにもそれぞれ範囲を決められ、同じ面の上に別々の範囲を作ることもできます。

{{ui:inspector.more}}では、模様をどこに付けるか（外側の壁・内側の壁、底と上端を何ミリなめらかなまま残すか、高さの帯、くっきりした角をなめらかに残すか）を選べます。底をなめらかにしておくと、ビルドプレートに平らに置けます。なめらかに残した場所のとなりでは、模様が少しずつ浮かび上がるようになじみ、何ミリメートルかけてなじませるかを{{ui:inspector.surfaceFade}}で決めます。この長さを小さくするほど角の近くまで模様が寄り、出っ張る模様は角のぎりぎりまで出てきます。サイコロのように平らな側面を持つ角ばったボディでは、そのきょりはなれたまっすぐな境目で止まり、みぞやひし形は短い壁で終わって、途中で切れない丸ごとのつぶだけが残ります。つまみのようなボディのまわりに彫り込んだみぞやローレットも、まっすぐな境目で止まり、ローレットは上と下で同じ見た目になります。{{ui:inspector.surfaceProfile}}はみぞや目地の断面の形を決めます。とがった形や平らな形は正確に作られ、丸い形は{{ui:inspector.surfaceDetail}}で決めた段階数で丸められます。

{{ui:inspector.surfaceEdgesGroup}}には、{{ui:inspector.more}}を開かなくても見えるように、エッジで起きることがまとまっています: {{ui:inspector.surfaceCapEdge}}、{{ui:inspector.surfaceKeepEdges}}、{{ui:inspector.surfaceMargin}}、{{ui:inspector.surfaceFade}}、その下に{{ui:inspector.surfaceRegionDraw}}。{{ui:inspector.surfaceMargin}}は、滑らかなままの部分の隣で、模様の周りにその幅の滑らかな枠を残します。額縁に入った絵のようで、その先で模様が徐々に現れます。{{ui:surfaceTexture.allRound}}で鋭いエッジを滑らかに保った箱では、各側面にそれぞれの枠が付きます。ヒンジ付きのふたを作ったあとでテクスチャを付けた箱は、あとでふたを変更しても両方を保ちます。ふたツールはテクスチャの下の箱でふたを変更し、同じ設定でテクスチャを付け直します。

{{ui:surfaceTexture.grooves}}、{{ui:surfaceTexture.knurl}}、{{ui:surfaceTexture.honeycomb}}、{{ui:surfaceTexture.bumps}}のほかに、まだまだたくさんの模様があります。{{ui:surfaceTexture.cells}}は石だたみやひび割れたねん土のような不ぞろいなマス目で、ハニカムと同じように目地がきれいに切られ、別の{{ui:inspector.surfaceSeed}}を選ぶと並び方が変わります。{{ui:surfaceTexture.hammered}}は手でたたいた銅のマグカップのつち目のように、大きさや深さが少しずつちがう丸いくぼみが重なり、これも{{ui:inspector.surfaceSeed}}を変えると新しく並びます。{{ui:surfaceTexture.topographic}}はゆるやかな地形の地図の等高線を描き、急なところほど線が近づいて盛り上がります。{{ui:inspector.surfaceCrackStyle}}で{{ui:surfaceTexture.topoStyleTerraces}}を選ぶと、線ではなく地形そのものが段々畑のような階段になり、{{ui:inspector.surfaceSeed}}を変えると別の地形になります。{{ui:surfaceTexture.knit}}、{{ui:surfaceTexture.rope}}、{{ui:surfaceTexture.weave}}は毛糸の編み目、ねじったロープ、たてひごとよこひごで編んだかごをまねた模様で、最初は実物大のふっくら盛り上がった形になっています。{{ui:surfaceTexture.grain}}はサンドブラストをかけたように表面を細かくザラザラにし、つなぎ目や引き伸ばしなしに全体の形に沿います。{{ui:surfaceTexture.wrinkle}}は、ちぢみ塗装がエンジンのヘッドカバーや古い計器に残すような、細かくうねったすじを再現します。つぶつぶと同じく空間の中に置かれ、{{ui:inspector.surfaceCoverageWrinkle}}ですじのふくらみが決まり、{{ui:inspector.surfaceSeed}}の数を変えると新しくしわが寄ります。{{ui:surfaceTexture.image}}は白黒の画像を高さの地図として使い、用意されている木目・地形・テラゾーなどの画像か、{{ui:inspector.surfaceImageLoad}}で読みこんだ自分の画像を使えます。そのうちの 4 つ（{{ui:surfaceTexture.imageSpiral}}、{{ui:surfaceTexture.imageDartboard}}、{{ui:surfaceTexture.imageCircles}}）は丸い模様で、丸い形が重なり合います。渦巻きとダーツボードはタイルの真ん中の円の中に入っているので、{{ui:surfaceTexture.tilingOnce}}を使うと置いた場所を中心に 1 つだけきれいに入ります。{{ui:surfaceTexture.imageTreeRings}}は切った丸太の断面で、髄のまわりの年輪、いくつかの乾燥割れ、外側の樹皮が入っています。これもタイルの真ん中にあります。明るい部分が最大の深さ（または高さ）になり、{{ui:inspector.surfaceSpacingImage}}でタイル 1 枚の幅を決め、{{ui:inspector.surfaceImageTiling}}でくり返すか、鏡合わせにするか、ずらして並べるかを選びます。{{ui:surfaceTexture.tilingKaleidoscope}}を選ぶと、タイルを鏡合わせにするだけでなく対角線でも折り返すので、画像の小さな一部分が万華鏡のようにつなぎ目のないかざり模様になります。透明な背景に描いた黒い線だけの SVG などの図は、その線のところが最大の深さになります。{{ui:surfaceTexture.tilingOnce}}を選ぶと、画像をシールのように 1 回だけ押し付けます。文字のときと同じように{{ui:inspector.surfaceTextAround}}と{{ui:inspector.surfaceTextHeight}}で真ん中の位置を決め、{{ui:inspector.surfaceImageWidth}}で幅を決めると、そのまわりはなめらかなままになります。面を選んでいるときは、{{ui:inspector.surfaceTextAround}}や{{ui:inspector.surfaceTextHeight}}がほかの場所を向いていても、必ず選んだ面の上に乗ります。2 色の図（SVG・PNG・JPEG）を 1 回だけ押し付けるときは、文字と同じように輪郭に沿って切り抜かれるので、斜めの線や曲線も階段にならずくっきり仕上がります。

{{ui:surfaceTexture.tufted}}は、ボタン付きのソファ、キルティングのバッグ、ダウンジャケットのように立体をクッションで覆います。{{ui:inspector.surfaceTuftStyle}}でクッションの並び方、{{ui:inspector.surfaceTuftSeam}}で縫い方、{{ui:inspector.surfaceTuftButton}}で縫い目が交わる所に付くボタン（またはなし）を決めます。クッションとボタンには、革やリネンなどそれぞれ別の表面を付けられ、{{ui:inspector.surfaceTuftButtonSurface}}ではすべてのボタンに画像を載せることもできます。丸い立体の周りには、クッションが継ぎ目なくちょうど一周します。箱では各面がそれぞれの区画になり、縁に沿ってなめらかな枠が残ります。{{ui:inspector.surfacePatternPart}}と{{ui:inspector.surfaceTuftButtonPart}}を使うと、ボタンだけが2色目用の独立したパーツになります。垂直な壁では、{{ui:inspector.surfaceDepth}}が{{ui:inspector.surfaceSpacingTufted}}の約4分の1までならサポートなしで印刷できます。球・卵形・ドームでは、{{ui:surfaceTexture.even}}にするとクッションが上までほぼ同じ大きさになります。

{{ui:surfaceTexture.carbon}}は綾織りのカーボン繊維をボディの表面に作ります。たての帯とよこの帯が 1 本ずつずれて上下に重なり、おなじみの斜めのしま模様が出ます。{{ui:inspector.surfaceCarbonWeave}}では、多くのカーボンパーツで使われる均等な{{ui:surfaceTexture.carbonTwill22}}か、たての帯が長くよこの帯が短く見える{{ui:surfaceTexture.carbonTwill21}}や{{ui:surfaceTexture.carbonTwill31}}を選べます。{{ui:inspector.surfaceSpacingCarbon}}でたての帯の幅を決め、{{ui:inspector.surfaceCarbonCross}}でよこの帯を広くしたりせまくしたりして変則的な織り方にできます（0 なら同じ幅です）。ボディを一周するときは、つなぎ目なく閉じるように帯の幅が少しだけ調整されます。1 本 1 本の繊維は細かすぎて印刷できないため、帯とその重なりが見える大きさになっています。

{{ui:surfaceTexture.bricks}}は、しっくいの目地がへこんだレンガの壁をボディに作ります。{{ui:inspector.surfaceBrickBond}}で積み方を選べます。ふつうの壁に多い{{ui:surfaceTexture.bondRunning}}、{{ui:surfaceTexture.bondStack}}、または長いレンガのあいだに短いレンガが入る積み方（{{ui:surfaceTexture.bondEnglish}}、{{ui:surfaceTexture.bondEnglishCross}}、{{ui:surfaceTexture.bondFlemish}}）があります。{{ui:inspector.surfaceSpacingBricks}}と{{ui:inspector.surfaceBrickHeight}}は目地から目地までの長さで、コップのまわりや箱の側面のはしからはし、下から上までレンガがまるごとぴったり並ぶように少しだけ調整されます。{{ui:inspector.surfaceBrickJoint}}で目地の幅を決めます。{{ui:inspector.more}}にある{{ui:inspector.surfaceBrickVary}}を上げると、古い壁のようにレンガごとの出っ張りに少しずつちがいが出ます。

{{ui:surfaceTexture.squares}}と{{ui:surfaceTexture.triangles}}は、同じ大きさのタイルを格子状に並べ、壁をまっすぐくっきり切り立てて浮き出させたりへこませたりします。三角は上向きと下向きが交互に列に並びます。{{ui:inspector.surfaceSpacingSquares}}・{{ui:inspector.surfaceSpacingTriangles}}と{{ui:inspector.surfaceTileGap}}は入力したとおりの正確な値になります。たとえば 3.2 mm の四角を 3.2 mm あけると、0.4 mm ノズルのちょうど 8 本分の幅になってきれいに印刷できます。格子はどの面でも真ん中にそろえられ、丸いボディを一周するときは整数個がぴったり回るようにすき間が少しだけ調整されます。{{ui:inspector.surfaceTileFromBottom}}をオンにすると、最初の列が下の角のぎりぎりから始まり、1 層目まで下がってブリムでしっかり支えられるようになります。2 つの側面の下半分だけにタイルを付けたいときは、その 2 つの面を選んでおき、上半分に補助ボディを重ねて{{ui:inspector.surfaceMask}}で{{ui:surfaceTexture.maskExclude}}を選びます（下を見てください）。{{ui:inspector.more}}で{{ui:inspector.surfaceProfile}}を{{ui:surfaceTexture.pointed}}にするとピラミッド型になり、{{ui:surfaceTexture.round}}や{{ui:surfaceTexture.dome}}にするとクッションのようにふっくらします。

チェス盤のような模様（飾りやゲーム盤）には、{{ui:surfaceTexture.squares}} で {{ui:inspector.surfaceTileChecker}} を設定します。チェス盤の黒いマスのように1マスおきに、その分だけ浅く（低く）なります。100 % では1マスおきにだけ模様が出ます。{{ui:inspector.surfacePatternPart}} と組み合わせるとそのマスが別パーツになり、2色で印刷できます。丸いボディでは偶数個でひとまわりするので、盤は裏側でもきれいにつながります。

{{ui:surfaceTexture.bricks}}で{{ui:inspector.surfacePatternPart}}をオンにすると、{{ui:inspector.surfaceBrickLoose}}でレンガを 1 個ずつ別のボディにできます。もとのボディはそのまま残り、レンガの間に目地として見えます。バンドルを開くと、レンガを個別に移動、着色、角丸め、削除できます。STEP ファイルでも正確な形のままです。{{ui:inspector.surfaceBrickSizes}}を上げると、粗い石のブロックのようにレンガと段の大きさが変わります。個別のレンガは平らな面だけに並び、最大 1500 個です。手で変更したレンガがあるときは、すべて並べ直す前にエディターが確認します。

![窓のある壁と個別のレンガ。角のいくつかを取り除き、1 個を前に出し、2 個を別の色にしています。](shot:loose-bricks)

{{ui:inspector.surfaceBrickPlaster}}を上げると、個別のレンガの上に古いしっくいの層ができ、不規則にはがれた部分からレンガが見えます。{{ui:inspector.surfaceBrickPlasterHole}}ではがれた部分の大きさ、{{ui:inspector.surfaceBrickPlasterDepth}}でレンガより張り出す量を決めます。しっくいは別のパーツなので、別の色で印刷できます。

{{ui:surfaceTexture.timber}}と{{ui:surfaceTexture.stones}}は、鉄道模型やジオラマの建物などに向いています。{{ui:surfaceTexture.timber}}は壁から木のはりを浮き立たせ、あいだのしっくいを低くします。{{ui:inspector.surfaceSpacingTimber}}の間かくで柱が立ち、{{ui:inspector.surfaceTimberHeight}}の階ごとに土台とはりがあり、そのあいだに{{ui:inspector.surfaceTimberRails}}が通ります。{{ui:inspector.surfaceTimberBracing}}で枠の中にどれくらい木を入れるか選べます。{{ui:surfaceTexture.timberBraces}}は両はしから真ん中へ斜めに伸び、{{ui:surfaceTexture.timberCross}}はいちばん下の横木の下に入り、{{ui:surfaceTexture.timberKnee}}は上の角に入り、{{ui:surfaceTexture.timberMixed}}は古い家のように両はしに斜めのすじかい、あいだに X 字や角のすじかいを入れます。{{ui:inspector.surfaceTimberBeam}}と{{ui:inspector.surfaceDepthTimber}}ではりの幅と高さを決め、{{ui:inspector.surfaceTimberGrain}}で木目を付けられます。0 % で木目なし、50 % より下では細かい線がいくつも入り、それより上では太くて深い 2 本のみぞになって、かんなをかけた木からあらい板まで作れます。レンガと同じように、区画と階は下の角から上に向かって丸ごと収まるように少し調整されます。{{ui:surfaceTexture.stones}}はいろいろな大きさの石をざっくり段に積んだ古い石垣を作り、しっくいの目地が低く、石がそれぞれ少しずつふくらみます。{{ui:inspector.surfaceStoneRound}}は角のとがった割り石（0 %）から丸い川原の石（100 %）まで変えられ、{{ui:inspector.surfaceStoneVary}}、{{ui:inspector.surfaceBrickJoint}}、{{ui:inspector.surfaceSeed}}で石の大きさのちがい、目地の幅、並び方を決めます。どちらも 1 色の形だけなので、{{ui:inspector.surfacePatternPart}}を使うと木のはりや石だけを 2 色目の別パーツにできます。{{ui:surfaceTexture.allRound}}でゆるく曲がった壁に付けると、れんが、木骨組み、石積み、四角、三角は 45° までかたむいた面でも目地にそってきれいに切られます。そこでは模様を正面から見るので、れんがは少し長くなります。

{{ui:surfaceTexture.siding}}も模型の建物向けで、壁を板で包みます。{{ui:inspector.surfaceSidingBoards}}で、下から上へ横に並べる{{ui:surfaceTexture.sidingLevel}}か、横に立てて並べる{{ui:surfaceTexture.sidingUpright}}かを選び、{{ui:inspector.surfaceSpacingSiding}}で板 1 枚の幅を決めます。{{ui:inspector.surfaceSidingLap}}を大きくすると板どうしが斜めに重なり、100 % では下見板のように壁から奥までいっぱいに傾いて出っ張り、0 % では板が平らになってあいだに{{ui:inspector.surfaceSidingGap}}のすき間だけがあきます。横張りの板は下の角から始まるので、いちばん下にも 1 枚丸ごとの板が来ます。

{{ui:surfaceTexture.roof}}は模型の建物の屋根をふきます。{{ui:inspector.surfaceRoofType}}で{{ui:surfaceTexture.roofShingles}}、{{ui:surfaceTexture.roofShakes}}、{{ui:surfaceTexture.roofSlate}}、{{ui:surfaceTexture.roofTiles}}、{{ui:surfaceTexture.roofSTile}}、{{ui:surfaceTexture.roofBeaver}}、{{ui:surfaceTexture.roofMetal}}から選べます。どの面でもいちばん低い軒先の辺から坂を上がるように段々に並べられるので、切妻屋根の両側ともあつい下側のはしが下に並びます。{{ui:inspector.surfaceSpacingRoof}}は 1 枚が表に出る長さ、{{ui:inspector.surfaceRoofWidth}}を 0 にするとその屋根材本来の幅になり、{{ui:inspector.surfaceRoofGap}}はとなりの材とのすき間です。深さは下のはしがどれくらい出っ張るかを決めます。金属屋根ではかわりに、{{ui:inspector.surfaceSpacingRoof}}の間かく（{{ui:inspector.surfaceRoofWidth}}を設定したときはその間かく）で出っ張ったつなぎ目（立平）が付きます。ほとんど水平な面はなめらかなまま残り、塔の円錐の屋根では 1 周に整数枚がぴったり並びます。{{ui:inspector.surfaceRoofPerCourse}}をオンにすると、{{ui:surfaceTexture.roofShingles}}、{{ui:surfaceTexture.roofShakes}}、{{ui:surfaceTexture.roofSlate}}、{{ui:surfaceTexture.roofBeaver}}はこうした円錐の上のほうでも幅を保ちます。各段にはその位置に収まる枚数が並び、先端は無地のままです。楕円の円錐でも同じです。ドームやすそが反って広がる屋根では、どの段も同じ枚数のままです。

{{ui:archPart.scale}}は、{{ui:surfaceTexture.bricks}}、{{ui:surfaceTexture.siding}}、{{ui:surfaceTexture.timber}}、{{ui:surfaceTexture.stones}}、{{ui:surfaceTexture.roof}}を H0（1:87）などの模型の縮尺に合わせます。同じ縮尺の窓やドアに合うように、どの寸法も実物から決まり、レンガは H0 で長さ 2.6 mm になります。レンガは目地を含めて 225 × 75 mm として数えます。どの寸法もあとから下で変更でき、別の縮尺、模様、屋根材を選ぶまで変更はそのまま残ります。目地と深さは、プリントで見えなくなるため 0.2 mm より小さくなりません。{{ui:archPart.scaleOwn}}では 1:10 から 1:500 までの縮尺を使えます。

{{ui:surfaceTexture.cracks}}の模様は、金継ぎのように折れ曲がりや枝分かれをしながら先へ向かって細くなるひびを表面に走らせます。{{ui:inspector.surfaceCrackStart}}でひびがどこから始まるか（花びんやコップの上のふち、底、お皿のふちから真ん中、またはランダムな場所）を決め、{{ui:inspector.surfaceCrackStyle}}ではいなずまのような形にもできます。{{ui:inspector.surfaceCrackGold}}をオンにすると、2 色目のフィラメント用に金色の別パーツがみぞをうめ、テクスチャを変えたり外したりしてもいっしょについてきます。{{ui:inspector.more}}では枝分かれ、ジグザグ、ふちのかけ具合を設定でき、{{ui:inspector.surfaceCrackSeed}}を変えるとひびの入り方が新しくなります。

{{ui:surfaceTexture.bark}}は丸太に木の皮の模様を付けます。{{ui:surfaceTexture.barkOak}}、{{ui:surfaceTexture.barkPine}}、{{ui:surfaceTexture.barkSpruce}}、{{ui:surfaceTexture.barkBirch}}、{{ui:surfaceTexture.barkBeech}}があり、それぞれに合った大きさと深さになります。{{ui:surfaceTexture.wood}}はボディを木のかたまりにします。{{ui:inspector.surfaceWoodType}}で木の種類（オーク、アッシュ、ブナ、マツ、ウォールナット）を選び、{{ui:inspector.surfaceWoodCut}}で皮をむいた丸太にするか、アーチ状の模様が出る板目の板か、まっすぐな線の柾目の板かを選びます。{{ui:inspector.surfaceRingWidth}}で木目を細かくしたりあらくしたりできます。{{ui:inspector.surfaceEndRings}}をオンにすると丸太の両はしに年輪が現れ、側面の木目ともぴったりつながります。本物の木のように年輪がボディの中まで通っています。{{ui:inspector.more}}で{{ui:inspector.surfaceWoodKnots}}を加えると、年輪がそのまわりをよけて曲がります。

{{ui:surfaceTexture.text}}模様では、ラベルを押し付けてはるようにボディへ文字を入れられます。貼る場所のまわりの面を平らに広げて計算するので、花びんのふくらんだおなかや斜めの壁、箱の角をまたぐ場所でも文字の大きさが崩れません。{{ui:inspector.surfaceTextAround}}（0° が正面、90° が右側）と、軸に沿った{{ui:inspector.surfaceTextHeight}}で場所を決めます。軸を X か Y にすると 0° が上側になるので、平らなプレートにも文字を入れられます。{{ui:inspector.surfaceDirection}}でほりこむか浮き出させるかを選べます。きつい角をまたぐとシールのようにちぎれることがあり、そのときはステータスにお知らせが出ます。ここでも{{ui:prop.textVertical}}で文字をたて書きに並べられます。面を選んでいるときは、{{ui:inspector.surfaceTextAround}}や{{ui:inspector.surfaceTextHeight}}が別の場所を向いていても、文字は必ず選んだ面の上に置かれます。

ボディの一部だけなめらかなまま残したり、一部だけにテクスチャを付けたりしたいときは、補助ボディを使います。その場所に直方体や円柱や球を置いて選び、{{ui:inspector.surfaceMask}}で{{ui:surfaceTexture.maskExclude}}か{{ui:surfaceTexture.maskOnly}}を選びます。すると半透明になり、別のボディにテクスチャを付けるときに（かくしているあいだも）効果を発揮します。プリントする前にかくすか削除してください。ほかのソリッドのボディもマスクにできますが、読みこんだモデル、バンドル、自分のテクスチャを持つボディ、三角形が 20,000 個を超えるボディは使えません。パイプやリングも使えます。その穴はマスクに含まれないので、中空の円柱にかぶせたパイプは外壁だけに模様を付け、内側と壁の厚さはそのまま残ります。

できあがりは読みこんだモデルと同じメッシュになりますが、もとのボディはそのまま中に残っています。あとから（保存したあとでも）選び直すと、カードには作ったときの設定がそのまま出ます。そこを変えて{{ui:inspector.surfaceChange}}をクリックすると、いまテクスチャ付きボディがある場所と大きさに合わせて、もとのボディにテクスチャを作り直します。{{ui:inspector.surfaceRemove}}を押すと、もとのつるっとしたボディにもどります。テクスチャを変え直すときにはマスク用のボディもまた使われるので、あとで直すかもしれないときは削除せずにかくしておいてください。これらの操作も「元に戻す」で 1 つずつもどせます。{{ui:inspector.surfaceChange}}を押したあとも、カードは作業していた模様グループを開いたままになり、設定をスクロールしているあいだもボタンはパネルの下に見えたまま残ります。白いボディでは模様が見えにくいので、{{ui:inspector.surfaceLook}}を使うとボディを無地の灰色で見やすく表示できます。これも見え方だけで、ボディそのものや色、エクスポートするファイルは変わりません。
テクスチャ付きの形状は、その下の形状の傾斜と先細りを保ちます。{{ui:inspector.slope}} と {{ui:inspector.narrow}} のカードはそれらをグレーで表示します。変更するには {{ui:inspector.surfaceRemove}} をクリックして変更し、テクスチャを付け直してください。

どの模様でも、{{ui:inspector.surfacePatternPart}}をオンにすると 2 色でプリントできるようになります。模様が別のパーツになり、{{ui:inspector.surfacePatternColor}}で色を決められます（最初はボディと引き立つ色が選ばれ、次からは前回選んだ色になります）。外側へ出す設定なら出っ張った部分だけが別パーツになってボディはもとのまま残り、内側へ入れる設定ならボディに模様がほられて、ひびの金のうめもののように表面まで別パーツでうまります。2 つはバンドルにまとまるのでいっしょに動き、それぞれの色を保ったまま、3MF ではスライサー用の 2 つのパーツとして書き出されます。テクスチャを変えたり外したりすると、模様のパーツもいっしょに変わります。模様グループがいくつもあるときは、すべて「外側へ」か「内側へ」の同じ向きにする必要があります。両方にまたがる模様はボディと 1 つのままになります。

## いろいろな色でペイントする

何色かでプリントしたいときは、{{ui:paint.title}}を使ってデザインの中で直接ボディの一部（面、丸い壁、穴の内側、丸い範囲、自分で囲んだところなど）に色をぬれます。スライサーのペイントツールと同じような働きですが、ぬった色もデザインといっしょに保存されます。ボディを 1 つ選んで、{{ui:editor.section.surface}}グループの{{ui:inspector.surfaceTexture}}のとなりにある{{ui:paint.title}}をクリックします。パネルにはこのデザインで使っている色が並び、{{ui:paint.customColor}}で自分の色を作ることもできます。その下の{{ui:paint.basicColors}}にはシェイプの色カードの色が入っています。あとは 6 つのツールのどれかを使って画面上で色をぬります。

![{{ui:paint.title}}](shot:tool-paint)

- {{ui:paint.mode.fill}}：お絵かきソフトのバケツツールのように、1 クリックでくっきりした角まで面全体をぬります。直方体の上面、円柱の側面、くぼみの底、穴の内側などをワンクリックでぬれます。{{ui:paint.angle}}は、どれくらい急な角でぬりつぶしを止めるかを決めます。90° にすると直方体の角をこえて広がります。クリックする前に、ぬられる範囲がポインターの下で光ります。見ながら [[Ctrl]] とマウスホイールで角度を大きくしたり小さくしたりできます。ボタンを押したままドラッグすると、通った範囲をすべてぬります。選んだボディから別の選んだボディへ移ってもかまいません。先に角度を決めてから、並んだ面の上をなぞります。範囲はボタンを離すまで光ったままで、まとめて 1 回の「元に戻す」で戻ります。離す前に [[Esc]] を押すと、何もぬりません。
- {{ui:paint.mode.circle}}：クリックした場所を中心に、決めた{{ui:paint.diameter}}の丸い色を表面につけます（曲がった面でも使えます）。ボディのくっきりした角で止まり、壁の裏側までぬけてしまうことはありません。
- {{ui:paint.mode.brush}}：ボディの上でマウスボタンやペンを押したまま動かして、{{ui:paint.diameter}}の幅の線をぬります。曲面や角に沿って表面をなぞり、壁の裏側まで突きぬけることはありません。ペンやペンタブレットを使うときは、{{ui:paint.pressure}}をオンにすると軽くふれたときに直径の 5 分の 1 まで細くぬれるので、目や歯や細い線に向いています。[[Ctrl]] とマウスホイール、または [ と ] のキーでブラシや円の大きさを変えられ、ボディの上のすけたボールでぬれる範囲がわかります。{{ui:paint.ball}}をオンにすると、スライサーの球モードと同じように、円やブラシで角の裏側やくぼみの中も含めてボールの中にあるすべてに色をぬれます。
- {{ui:paint.mode.height}}：クリックすると、その高さでボディのぐるり 1 周に、ハチマキのように{{ui:paint.band}}の高さの水平な帯をぬります。すけたリングでぬられる場所がわかります。ポインターの横の数字は、ボディの一番低い点から数えて、帯がどこからどこまでかを示します。正確に置くには、{{ui:paint.bandFrom}}に帯の下端の高さを入力し、{{ui:paint.bandPaint}}をクリックします。
- {{ui:paint.mode.lasso}}：マウスのボタンを押したまま範囲をぐるっと囲みます。囲った中で見えている部分だけがぬられ、その裏側はぬられません。
- {{ui:paint.mode.magnet}}：角や境目に沿ってだいたいクリックしていくと、面が曲がるところ、後ろの景色との輪郭、すでにぬってある色の境目を線が自動で見つけます。最初の点をクリックするか、ダブルクリックするか、[[Enter]] を押すと輪が閉じます。[[Backspace]] で最後の点を 1 つもどし、[[Esc]] で線を消します。なげなわと同じく、囲んだ中で見えている部分がぬられます。ブラシでふちどった目の中をぬりつぶしたいときは、ふちに沿って一周クリックするだけです。目のくぼみのふちのように、形作られた表面のゆるやかな曲がりも感じ取ります。{{ui:paint.smooth}}をオンにすると、線を引く前にがたつきをならします（なげなわでも使え、角はそのまま残ります）。

![ツールのうち 3 つでぬった直方体。上面は黄色でぬりつぶし、手前に白い円、側面になげなわで描いた緑の星があり、となりにペイントのパネルが開いています。](shot:paint)

ブロックの壁のように、いくつものボディをまとめてぬることもできます。すべて選んで{{ui:paint.title}}を開きます。{{ui:paint.mode.lasso}}、{{ui:paint.mode.magnet}}、{{ui:paint.mode.brush}}、{{ui:paint.mode.height}}は、選んだボディのうち届くものすべてをぬり、{{ui:paint.mode.fill}}と{{ui:paint.mode.circle}}はクリックしたボディをぬります。ボディはそれぞれ別のままで、全体にかけた1回は「元に戻す」でも1回分です。いくつものボディの上に描いたなげなわは、ほかのボディにかくれた所をぬりません。後ろにあるボディや、ブロックどうしがふれあう面です。

{{ui:paint.eraser}}を使うと同じツールで色を消せ、{{ui:paint.clear}}ですべての色を一度に消せます。1 筆ごとに元に戻すの 1 回分になるので、[[Ctrl]]+[[Z]] で最後の 1 筆を取り消せます。ぬっているあいだも、ふだんどおりマウスの右ボタンでビューを回せます。{{ui:paint.done}}か [[Esc]] でパネルを閉じます。{{ui:paint.gaps}}は仕上げに便利です。{{ui:paint.gapArea}}より小さな 1 色の点々をまわりの色に合わせるので、小さなぬり残しが消え、プリンターが色を替える回数もへります。

{{ui:paint.pick}}は、ビューにあるどのボディからでも色を取れます。その色が見えているところをクリックすると、続けてその色でぬれます。{{ui:paint.replace}}は、ぬっているボディでその色が見えているところを、ボディ自身の色もふくめて、すべて別の色に変えます。なくす色を選んでから、その下のボタンをクリックします。元に戻すのも 1 回です。

{{ui:paint.mode.smooth}}は、色と色の境目をきれいに整えます。スライサーでぬった 3MF のようにメッシュの三角形に沿ってぬられた色や、ふるえる手で引いた線は、境目が段差や波になっています。このツールはそれをなめらかな線にします。ボディの表面はまったく変わりません。境目の上をなぞるとそこがなめらかになり、{{ui:paint.smoothAll}}を押すとすべての境目を一度になめらかにできます。その前に、ビューの線で境目がどこを通るようになるかがわかります。{{ui:paint.smoothStrength}}は、どのくらいの長さまでの段差や波を消すかを決めます。それより長い形は残ります。{{ui:paint.smoothAngle}}は、とがっているべきところを残します。境目の角は、曲がりがこの角度以上なら、四角形や星のように角のまま残ります。ボディのエッジに沿った境目も、エッジがそれだけとがっていればエッジの上に残ります。小さな点や細い線は大きさが変わらず、3 つの色が出会うところも、すき間なく出会ったままです。なめらかにする操作は、1 回ごとに「元に戻す」の 1 回分です。とても大きなメッシュでは、1 回で増やせる三角形の数に限りがあります。そこで止まったときはステータスバーに表示され、もう一度なめらかにすると続きができます。

{{ui:paint.mirror}}は、1 筆ごとにボディの反対側にもぬります。{{ui:paint.mirror.x}}、{{ui:paint.mirror.y}}、{{ui:paint.mirror.z}}のどれか 1 つでも、いくつか同時にでも使えます。2 つの目、2 つの耳、4 本の足を一度にぬれます。ボディの真ん中を通るすけた平面で鏡の位置がわかり、2 つ目のボールで、ブラシが反対側のどこをぬるかがわかります。鏡はボディのもので、ボディといっしょに回ります。両側が同じ形でないボディでは、塗りつぶし、円、ブラシの線は、鏡に映した向きを向いているいちばん近い表面にぬられます。反対側の届く範囲にそういう表面がなければ、そこには何もぬりません。なげなわは、鏡に映した輪郭の中に反対側から見えているところをぬり、高さ帯は鏡に映した高さにぬります。1 筆とその鏡写しは、まとめて「元に戻す」の 1 回分です。消しゴムと、{{ui:paint.mode.smooth}}のブラシもミラーされます。

円やなげなわの境目はボディのメッシュにきちんと切りこまれるので、直方体の面にぬった円もいくつかの三角形でガタガタにならずきれいな丸になり、ボディも閉じたまま保たれます。ぬった色はそのボディに付いているので、ボディといっしょに移動・回転し、大きさを変えるといっしょに伸び縮みします（変更したあと行き場がなくなった筆あとだけは省かれます）。3MF でエクスポートするとぬった面として書き出されるので、OrcaSlicer、Bambu Studio、PrusaSlicer でそれぞれのフィラメントを使って印刷できます（[ファイルと保存](chapter:files-and-saving)を見てください）。OBJ も色を保ちますが、STL は 1 色になります。逆に、これらのスライサーで塗った 3MF は、塗った面をボディのぬり色として持ちこみ、自分でぬった色と同じように変えられます。

穴をあけた直方体のように 1 つのボディにまとめられたグループは、1 つのボディとしてぬれます。穴を切り抜いたあとで色をぬっておけば、「グループを編集」で中身を直しても色は残ります。バンドルの中のパーツは 1 つずつぬります。色をぬったボディは、ほかのパーツとグループ化しても、穴を切り抜いても、色が残ります。グループは「{{ui:inspector.multicolor}}」がオンの状態で始まります。「{{ui:inspector.multicolor}}」をオフにすると、グループは 1 色で表示されます。「{{ui:inspector.multicolor}}」がオンのグループは、角を丸めたり面取りしたり、壁を内側へ付けて中空にしたり、面を削除したり、簡略化したり、分割したりしても色が残ります。「{{ui:editor.tool.offset}}」や「{{ui:inspector.surfaceTexture}}」のあと、または壁を外側へ付けて中空にしたあとは色が消えることがあり、そのときはステータスバーに表示されます。閉じていない読みこみメッシュは、そのメッシュの三角形ごとに色がぬられます。

## 花びん

{{ui:shape.vase}}は、花びん、植木鉢、ランプシェードのための特別なボディです。大きさは{{ui:inspector.properties}}、全体の形は{{ui:inspector.vaseForm}}カード、模様は{{ui:inspector.vasePattern}}カードにあり、保存したあとでもいつでも直せます。

![花びんとその設定。最初に直径と高さがあり、その下に形と模様がそれぞれのカードで並びます。](shot:vase)

- {{ui:prop.vaseProfile}}：ボトル、ふくらみ、くびれ鉢、たる、円柱、じょうごから選べます。高さといちばん広い部分の直径がこのシェイプ自身のサイズなので、ハンドルをドラッグするか、{{ui:prop.vaseDiameter}}と{{ui:prop.height}}に入力します。
- {{ui:prop.vaseSection}}：円、角丸多角形、波型（やわらか・とがった・アーチ・ひれ）があります。{{ui:prop.vaseTwist}}で上に向かってねじり、{{ui:prop.vaseSway}}で行ったり来たりゆらせます。
- {{ui:prop.vaseVaseMode}}：オンにすると、スライサーの花びんモード（らせんモードとも呼ばれます）向けの中身のつまったボディになります。スライサーが 1 本の壁をらせん状に積み上げて、上面とインフィルを省いて印刷します。{{ui:prop.vasePrintView}}をオンにすると実際に印刷されるとおりの上があいたうすい容器として見え、オフにすると中身のつまったボディで見えます。{{ui:prop.vaseVaseMode}}をオフにすると、ふつうに印刷するための本物の壁と底がつきます。{{ui:prop.vaseBottom}}を 0 mm にすると底のない中空の花びん（ベル、吹き口、パイプのように両はしがあいた筒）になります。{{ui:prop.vaseRimEdge}}と{{ui:prop.vaseBaseEdge}}で上のふちと底の外側の角をそれぞれ{{ui:lid.topEdgeSize}}で丸めたり面取りしたりできます。中空の花びんでは、上のふちが外側と内側の両方から（それぞれ最大で壁の厚さの半分まで）形作られるので、完全に丸いふちになります。壁の模様や表面テクスチャはそのまますべて保たれます。

{{ui:prop.vaseSection2}}を使うと、たとえば底は円で上は六角形のように、上へ向かって断面を別の形へなめらかに変えられます。

出したばかりの花びんは無地です。{{ui:inspector.vasePattern}}カードにはすべての模様が実際の花びんの見た目に近い絵つきのタイルで並んでいます。みぞ、しま模様、ボロノイの目地、カット面のほかに、{{ui:vase.effectPetals}}、{{ui:vase.effectTulipLeaves}}、{{ui:vase.effectScales}}、{{ui:vase.effectHexagons}}のような立体的なうきぼり模様や、計算で作られる{{ui:vase.effectBricks}}・{{ui:vase.effectKnit}}・{{ui:vase.effectHammered}}、いろいろな葉の形を選べる{{ui:vase.effectLeaves}}（{{ui:vase.leafOwn}}で葉っぱの半分を自分で描くこともできます）があります。{{ui:vase.effectPicture}}では、自分の画像や入力した{{ui:prop.vasePatternText}}をうきぼりとして花びんに入れられます（明るいところが出て暗いところがへこみ、全体・ぐるっと一本の帯・1 回だけのどれかにできます）。うきぼりは花びんのもとの形にのり、あいだの地が{{ui:prop.vaseReliefDepth}}だけへこむので、もとの輪郭からはみ出しません。{{ui:prop.vasePatternCount}}で 1 周に何回くり返すかを決め、{{ui:prop.vaseZoneFrom}}と{{ui:prop.vaseZoneTo}}でどこからどこまで模様を入れるかを決めます。花びんが細くなる場所では模様もいっしょに小さくなりますが、{{ui:prop.vaseLeafFixed}}をオンにすると大きさを同じに保ったまま首のまわりの数だけをへらします。{{ui:inspector.more}}の中には細かい設定と最初からオンの{{ui:prop.vasePrintFriendly}}があり、うきぼりの下のふちをどれも 45° 以下の傾きにしてサポートなしで印刷できるようにします。ふたをはめる首のところまで模様がかかるときは、首の部分をなめらかに残すボタンが出ます。スライダーをドラッグしているあいだは画面にざっくりした形で表示され、離すと細かい形が作られます。

花びんの設定の上のほうにある{{ui:inspector.vaseDraw}}を押すと、作業エリアの上に専用の大きなウィンドウが開き、本当のミリメートルで自分で花びんを描けます。タイトルバーで動かし、角を引っ張って大きくでき、変更するたびに画面の花びんもすぐ変わります。{{ui:vaseDraw.tabProfile}}は横から見た形です。点をドラッグすると、いちばん上の点が高さ、いちばん広い点が直径になり、{{ui:vaseDraw.handle}}で点に傾きを、{{ui:vaseDraw.corner}}で折れ角を付けられます。{{ui:vaseDraw.tabSection}}は上から見た断面で、{{ui:prop.vaseDrawSymmetry}}を使うと描いた線を左右対称にしたりくり返したりできます。設定の円や多角形には、ドラッグできる点が最初から付いています。図の横の「{{ui:vaseDraw.groupShapes}}」では、星、歯車、ハートなどを出発点に選べ、その点もドラッグできます。{{ui:vaseDraw.tabTwist}}では高さに沿ったねじれを曲線で描けます。お絵かきソフトで作った SVG ファイルは断面や全体の形にでき、見本になる花びんのメッシュ（STL・3MF・OBJ）は全体の形として読みこめます。花びんの写真を後ろに置いてなぞることもでき、{{ui:vaseDraw.takeOutline}}で輪郭を取り出せます。{{ui:vaseDraw.trace}}でも同じように設定しながら取り出せます。背景とのくっきり具合を決める{{ui:vaseDraw.traceThreshold}}、{{ui:vaseDraw.tracePoints}}（3〜40）、{{ui:vaseDraw.traceCorners}}があり、まず写真の上に赤い線で新しい形が表示され、{{ui:vaseDraw.traceApply}}を押すと花びんに反映されます。棚や部屋など背景がごちゃごちゃしていて自動で見つからないときは、**{{ui:vaseDraw.traceLasso}}**でつかまえられます。花びんのまわりに沿ってだいたいクリックしていくと、点と点のあいだの線が自動でふちをたどり、最初の点をクリックするかダブルクリック、または [[Enter]] で閉じます。するとそのなげなわから形が作られます（{{ui:vaseDraw.traceLassoOff}}でもういちど自動検索にもどせます）。マウスを 1 回ドラッグするごとに「元に戻す」の 1 回分になり、ドラッグしているあいだは画面にざっくりした形で表示されます。本体の形は、回転させるスケッチと同じように軸の左側に描きます。右側はその鏡像です。描き終えたら、下の**{{ui:inspector.vaseDrawDone}}**でウィンドウを閉じます。描いた内容はすでに花びんに反映されています。

![花びんを描くウィンドウ。方眼の上に点のある輪郭、その横に選んだ点の入力欄があります。](shot:vase-drawing)

線はスケッチと同じように編集できます。[[Alt]]（Mac では [[Option]]）を押しながら線の好きなところをドラッグすると曲がり、点はその場に残ります。[[Alt]] を押しながら点をクリックすると {{ui:vaseDraw.corner}} と {{ui:vaseDraw.round}} が切り替わり、[[Alt]] を押しながらハンドルをつかむとハンドルが分かれて、その側だけが動きます。線をダブルクリックすると点が増えます。{{ui:sketch.refine}} をオンにすると、[[Esc]] を押すまで、線を1回クリックするたびに点を追加し、点をクリックするたびにその点を削除できます。表示のボタンはスケッチと同じく左上にあり、右下の{{ui:inspector.snapGrid}}で点が吸着する間隔を決めます。{{ui:vaseDraw.groupPhoto}}では、写真に写っている物の実際の高さと幅をスライダーで設定します。

{{ui:inspector.vaseForm}}カードのいちばん上にある{{ui:vase.purpose}}で、このボディを{{ui:shape.vase}}にするか{{ui:vase.purposePot}}にするか選べます（ライブラリにも植木鉢専用のタイルがあります）。植木鉢にすると、植木鉢向けの形（{{ui:vase.profilePotClassic}}、{{ui:vase.profilePotTub}}、{{ui:vase.profilePotBowl}}）、本物の壁、水ぬき穴、受け皿と、それに合わせた{{ui:vase.purposePot}}カードが出ます。{{ui:prop.vaseDrainHoles}}で水ぬき穴のオン・オフを切り替え、その下の行で穴の数と広さを決めます。{{ui:prop.vaseDrainCenter}}で、中央に別の大きさの穴をあけます。{{ui:prop.vaseDrainAround}}は調整できる{{ui:prop.vaseDrainRing}}（0なら底の大きさで決まります）の上に、{{ui:prop.vaseDrainStartAngle}}から並びます。入らない穴は省かれ、チェックがその理由を伝えます。理由は穴の項目のすぐ下にも表示されます。{{ui:prop.vaseSaucer}}では鉢をのせる皿を選べ、水平な{{ui:vase.saucerFormPlate}}や{{ui:vase.saucerFormHug}}（鉢を半分包む{{ui:prop.vaseSaucerRise}}を付けられます）、または鉢の下にすき間なく付いて下の輪郭をそのまま続けるおわん{{ui:vase.saucerDocked}}（ピンまたは磁石で止めます）が作れます。{{ui:prop.vaseInnerPot}}をオンにすると、水やりのときに持ち上げられる底に穴のあいたインナーポットが付き、鉢にひれやアーチがあっても内側の壁とのすき間を保ちます。{{ui:prop.vaseWallMount}}では鉢の背中を平らにしてレールを付け、壁にねじ止めするホルダーをいっしょに作ります（鉢を上から差しこむとねじがかくれます）。{{ui:vase.partsAssemble}}を押すと、受け皿やインナーポット、ふた、ホルダーを鉢のまわりに組み立てて合い具合を見られ、パーツどうしがぶつかっていないかも確かめられます。ぶつかる組み合わせがあればすべて名前が表示され、なければ{{ui:vase.assemblyFits}}と出ます。{{ui:inspector.vasePartsMake}}を押すともういちど印刷用にならびます。

{{ui:vase.purpose}}の 3 つ目の選択肢は{{ui:prop.vaseLamp}}です（これもライブラリに専用のタイルがあります）。サポートなしで印刷できるシェードの形（{{ui:vase.profileShadeCone}}、{{ui:vase.profileShadeBell}}、{{ui:vase.profileShadeDome}}、{{ui:vase.profileShadeLantern}}、{{ui:vase.profileShadeDrum}}）、うすい壁、ソケット用の支えが付きます。{{ui:prop.vaseLampSpokes}}を使うとソケットのまわりの板がスポークで支えたリングになり、光やあたたかい空気が通ります。{{ui:vase.lampOnBase}}にすると底のないシェードが、中に LED ライトやねじ式ソケットを入れる専用の台座の上に乗ります（{{ui:prop.vaseLampBaseShape}}、{{ui:prop.vaseLampBaseHeight}}、{{ui:prop.vaseLampBaseRibs}}）。ケーブルは台の後ろから出ます。{{ui:vase.lampWall}}は壁掛けライトになり、シェードの前半分に平らな背中が付き、ねじ穴のある背板が別のパーツとして作られます。{{ui:prop.vaseLampBulb}}ではよく使われる電球（または自分の寸法）をシェードの中にあてはめてみられ、プリントチェックで入るかどうかと壁までのきょりを教えてくれます。スライサーの花びんモードでは、シェードを台座や LED ライトの上にかぶせて使うため、底の層（ボトムレイヤー）なしで印刷します。

{{ui:vase.profileShadeEnds}}は、シェードの中央をまっすぐに保ち、両端だけを細くします。{{ui:prop.vaseEndTop}}と{{ui:prop.vaseEndBottom}}で各端からどれだけ離れた所で始まるか、{{ui:prop.vaseEndTopWidth}}と{{ui:prop.vaseEndBottomWidth}}で端の細さ、{{ui:prop.vaseEndForm}}で壁が内側へ曲がるか傾くかを決めます。上と下は、ビューに立っているシェードの向きで考えます。短い高さで端を大きく絞るほどオーバーハングが強くなります。サポートが必要なときは印刷チェックが知らせます。

{{ui:shade.card}}カードでは、シェードの壁に写真を入れられます。壁の厚さが写真に合わせて変わるので、ランプをつけると写真が浮かび上がります。円すい、ベル、ドーム、ドラムの形でも、角のあるシェードでも使えます。必要なのは {{ui:shade.start}} だけです。{{ui:shade.addPhoto}} で、違う写真を 8 枚まで入れられます。{{ui:shade.count}}が写真の枚数より多いときは、写真が順番にくり返されます。{{ui:shade.layout.frames}}では、画像はすべて同じ大きさで、まわりに無地の壁が残ります。{{ui:shade.fit}} を押すと、シェードに入るいちばん大きいサイズになります。{{ui:shade.layout.around}}では、写真がシェード全体を分け合い、間に無地の帯が入ります。画像の大きさは壁に沿って測るので、シェードがどれだけ斜めでも、顔が押しつぶされることはありません。レリーフは内側にあるので、ランプをつけるまでシェードはなめらかに見えます。{{ui:lithophane.relief}}で外側に変えることもできます。シェードの模様は、写真のところで途切れます。つり下げるシェードは上下逆に印刷するので、3D ビューでは写真が逆さまになっています。写真を入れたシェードは、壁の厚さが場所によって違うので、花びんモードでは印刷しないでください。

{{ui:inspector.vaseFloor}}カードには、形以外にボディに必要なものがまとまっています。中空の花びんでは、そこへ向かう坂のある水ぬき穴、中空の足、ランタンやかご用の透かし壁（{{ui:prop.vaseCutout}}：ボロノイ、ハニカム、ひし形、丸）、つり下げ、ソケット立て、LED ライトの上、専用の台座の上、または壁掛けの{{ui:prop.vaseLamp}}が選べます。中身のつまった花びんでは、{{ui:prop.vaseReinforce}}で細い切れ目を入れると、スライサーが花びんモードのまま一度に内側のリブや二重の壁を印刷します。ゴム足をはめるくぼみはどちらにも付けられます。{{ui:prop.vaseRubberFootRing}}と{{ui:prop.vaseRubberFootStartAngle}}で位置を決めます。水ぬき穴の円と同じです。0 では各くぼみが縁の近くに置かれます。くぼみに重なる水ぬき穴は省かれ、チェックがそれを知らせます。{{ui:prop.vaseWatertight}}をオンにすると、中空の花びんの壁と底の厚さを 1.6 mm 以上に引き上げます。

{{ui:inspector.vaseParts}}カードで花びんに付属品を付けます。{{ui:prop.vaseLegs}}は花びんと一体にして作ることも、底に差しこみ穴をあけて差しこみ式にすることもでき、スタンドは下から花びんを支えます。{{ui:prop.vaseSaucer}}は水を受け止めたり、足の中にかくれたりします。中空の花びんには{{ui:prop.vaseInsert}}を入れられます（植物用の内鉢、底に水をためる自動給水型、くきや試験管を立てるホルダーがあります）。{{ui:prop.vaseLid}}はふちにかぶせるもの、みぞにカチッとはめるもの、壁のねじ山に回してしめるものを選べます。{{ui:vase.lidTeapot}}にするとティーポットのように花びんの上の部分そのものがふたになります。{{ui:prop.vaseLidHeight}}（または底から測る{{ui:prop.vaseLidJoint}}）でどれくらいをふたにするかを決め、模様やねじれはつなぎ目をこえてそのまま続き、内側のふちで口にはまり、{{ui:prop.vaseLidKnob}}で上の穴に接着するつまみも付きます。{{ui:inspector.vasePartsMake}}を押すと、これらのパーツが花びんのとなりに印刷できる向き（上下逆さまのほうがきれいに印刷できるものは逆向き）で独立したオブジェクトとして並びます。花びん側には差しこみ穴やみぞ、ねじ山がすでに付いています。{{ui:prop.vaseVaseMode}}がオンのときは、どれも付きません。差しこみ式の足や、カチッとはめるふた、ねじぶた、ティーポットのふたには、中空の花びんが必要です。設定を変えたときはもういちどならべ直してください（前のパーツが新しいものに入れ替わります）。たとえば細いくびれを内鉢が通らないときなど、その花びんに合わないパーツがあるときはエディターがお知らせします。足は3本以上です。足があるときはゴム足用のくぼみはなく、底の穴は差し込み式の足の差し込み口です。{{ui:prop.vaseLegs}}で{{ui:vase.legsNone}}を選ぶとなくなります。

{{ui:inspector.vasePrint}}カードでは、この花びんを印刷するのに何が必要かを教えてくれます。選んだ{{ui:prop.vaseMaterial}}での重さとフィラメントの長さ（中身のつまった花びんなら、壁を 1 本の線で描くスライサーの花びんモードで計算した値）が出ます。その下には印刷のポイントが並びます。45° をこえるオーバーハングとその場所、うすすぎる壁、ふた・ランプ・足に必要なこと、リブや二重壁のためのスライサー設定などです。ティーポットのふたは、上の面を下にして逆さまに印刷される向きでチェックされるので、ふちに向かって細くなる肩の部分はオーバーハングになります。いちばん上の色つきの行にまとめが出ます（{{ui:vase.verdictFine}}、{{ui:vase.verdictSupports}}、{{ui:vase.verdictNotes}}）。うきぼり模様があるときは、オーバーハングになる下のふちや細かすぎて印刷できない模様の部分も教えてくれます。

{{ui:prop.vaseQuality}}は、花びんをどれくらい細かい三角形に分けるかを決めます。細かいほどなめらかに見えますが、大きな花びんではエディターがおそくなります。

無地の丸い花びんは、スケッチを回転させて作ったものと同じく正確なボディになります。条件は{{ui:prop.vaseSection}}が円で、模様がなく、上のふちと底の角がまっすぐで、切り抜きが何もないこと（水ぬき穴、透かし壁、ふた、ランプ、足、中空の足、ゴム足用のくぼみ、壁掛けレールがないこと）です。このときは{{ui:editor.tool.chamfer}}、{{ui:editor.tool.fillet}}、{{ui:editor.tool.deleteFace}}が使え、STEP エクスポートでも本物の曲がった壁として書き出されます。それ以外の花びんは三角形のメッシュのままになります。

## Patties：模様のプレート

{{ui:shape.patties}}は模様の入った平らなプレートで、絵付けやペイントのステンシル、スタンプ、ねん土に模様を写すマット、なべ敷き、通気口カバーなどになります。ライブラリの{{ui:library.section.decorative}}にあります。プレートは毎回設定から作り直されるので、保存したあとでもいつでも全部変えられます。

![{{ui:shape.patties}}](shot:tool-shape-patties)

- {{ui:prop.pattiesPattern}}：{{ui:patties.pattern.warp}}、{{ui:patties.pattern.dots}}、{{ui:patties.pattern.petals}}、{{ui:patties.pattern.scales}}、{{ui:patties.pattern.waves}}、{{ui:patties.pattern.cells}}、{{ui:patties.pattern.bricks}}、{{ui:patties.pattern.triangles}}、{{ui:patties.pattern.diamonds}}、{{ui:patties.pattern.weave}}、{{ui:patties.pattern.herringbone}}、{{ui:patties.pattern.rays}}、{{ui:patties.pattern.pegboard}}。{{ui:patties.group.patterns}}の下では形が互いにかみ合い、{{ui:patties.group.figures}}の下ではハート、しずく、月、十字、葉、足あと、六角形、星から選べて、それぞれが独立した図形です。模様を選ぶとちょうどよい最初の値になり、その下の行にはその模様で使う項目だけが表示されます。らんの下の行には、プレートに何個の図形が入り、プレートのどれくらいの割合を占めるかが書かれます。
- {{ui:prop.pattiesMode}}：図形でプレートをくり抜くか、プレートの上に立てるか、プレートにへこませるか、プレートなしで図形だけを出すかを選べます。図形だけにして「穴」に変え、ほかのボディとグループ化すると、そのボディに模様を切り抜けます。
- {{ui:prop.pattiesGap}}：2 つの図形のあいだに残るプレートのいちばんせまい幅（mm）です。2 つの図形のあいだの橋はこれより細くならないので、ステンシルがバラバラにならず橋の部分もちゃんと印刷できます。花の花びらのあいだでは橋の幅は半分になりますが、少なくとも 0.4 mm（一般的なノズルで引く線 1 本分の幅）はあります。{{ui:patties.mode.raised}} では橋は図形のあいだの溝にすぎず印刷されないので、0.05 mm 刻みで 0.2 mm まで細くできます。鉄道模型のレンガの細い目地に使えます。{{ui:prop.pattiesFrame}}は模様のまわりのつまったふちの幅です。
- {{ui:prop.pattiesBulge}}：0 より大きくすると、ある 1 点のところで図形がいちばん大きく、そこから離れるほど小さくなります。0 より小さくすると逆になります。中心を決める 2 つの行でその点を動かせます。輪に並べるときは、行は{{ui:prop.pattiesFocusRing}}の 1 つだけです。
- {{ui:prop.pattiesLayout}}：{{ui:patties.layout.straight}}か{{ui:patties.layout.polar}}を選びます。輪に並べるときは、どの図形も形を保ったまま外側の輪に行くほど大きくなり、橋の幅は外ふちでも真ん中でも同じ太さになります。
- {{ui:patties.pattern.pegboard}}：{{ui:patties.pegboardHint}}
- {{ui:prop.pattiesTilt}}：{{ui:patties.tiltHint}}
- {{ui:prop.pattiesShakeMove}}、{{ui:prop.pattiesShakeTurn}}、{{ui:prop.pattiesShakeSize}}：{{ui:patties.shakeHint}} 別の{{ui:prop.pattiesSeed}}にすると配置をやり直せます。有孔ボードはサイズが変わらないので、フックもちゃんと合います。
- {{ui:prop.pattiesChamfer}}：{{ui:patties.chamferHint}}

{{ui:patties.group.figures}}では、ハート・しずく・月・十字・葉・にくきゅう・六角形・星、または自分で用意した 1 つの図形をくり返し並べます。{{ui:inspector.pattiesMotifLoad}}を使うと、図面（SVG）や画像（PNG・JPG）から輪郭をなぞって取りこめます。図形の内側にある穴はうめられるので、ステンシルから部品が抜け落ちてしまうことはありません。オリジナル図形では、図形に合わせて列の間隔が決まります。平らな辺を下にした六角形のように左右がとがった図形は少し小さくなり、ハチの巣のように列がかみ合います。横に並べる数を減らすと、また大きくなります。{{ui:prop.pattiesAlternate}}：{{ui:patties.alternateHint}}

{{ui:prop.pattiesOutline}}で{{ui:patties.outline.polygon}}や{{ui:patties.outline.star}}を選ぶと、六角形・三角形・星形のように角のあるプレートになります。{{ui:prop.pattiesCorners}}や{{ui:prop.pattiesPoints}}で 3 から 12 まで数を決められます。最初はすべての辺が同じ長さで作られ、引っ張って別のサイズにするとそれに沿って伸びます。

{{ui:prop.pattiesOutline}}で{{ui:patties.outline.fan}}を選ぶと、マグカップや植木鉢用のステンシルが作れます。器の上のふちの直径・底の直径・側面の長さを測って入力すると、器の側面を平らに広げた扇形のプレートになります。厚さ 0.6〜1 mm で印刷すると器にくるっと巻き付けられ、模様の列が器を水平にぐるっと一周します。{{ui:prop.pattiesSeamless}}をオンにすると両はしに橋の半分ずつだけを残すので、巻いて両はしが出会うところでも模様がきれいにつながります。

設定の下にある{{ui:inspector.pattiesSvg}}を押すと、プレートの外側とすべての図形をレーザーカッターやカッティングプロッター向けのミリメートル単位の図面ファイルとして保存できます。

模様プレートは正確なボディです。フィレット、面取り、穴あけに対応し、STEP エクスポートにも入ります。とても大きな模様はメッシュのまま残り、グループ化や切り抜き、STL・3MF へのエクスポートができます。

## フォトフレーム

{{ui:shape.pictureFrame}}は写真や版画を入れるフレームで、裏側にガラス・写真・マット・裏板を入れる欠き込みがあります。ライブラリの{{ui:library.section.decorative}}にあります。前面を上にしてあおむけに置かれます。この向きならサポートなしで印刷できるからです。フレームは毎回設定から作り直されるので、いつでも全部変えられます。

![前面を上にしてあおむけに置かれたフォトフレーム。印刷するときの向きそのままです。](shot:picture-frame)

- {{ui:pictureFrame.pictures}}：{{ui:pictureFrame.pictures.single}}、{{ui:pictureFrame.pictures.joined}}、{{ui:pictureFrame.pictures.hinge}} から選びます。2 枚は同じサイズです。横に並べると中央の枠を共有し、全体を 1 つのフレームとして壁に掛けられます。ヒンジでつなぐと、開いた本のように棚に立つ 2 つのフレームになります。{{ui:inspector.separateParts}} で分離すれば、それぞれを背面を下にして別々に印刷できます。その後、各ヒンジに 1.75 mm のフィラメントを差し込んで軸にします。必要な長さは設定の下の行に表示されます。ヒンジにはまっすぐな辺が必要なので、楕円では中央の枠を共有する形になります。回転つめがある場合は、分けた後に各フレームをそのつめと一緒に選択して{{ui:editor.tool.bundle}}([[Ctrl]]+[[B]])を使うと、まとめて動かせます。{{ui:pictureFrame.hingeFlat}} をオンにすると、2 つのフレームが本のように表面どうしを合わせて平らに閉じ、ヒンジに力がかかりません。そのためヒンジが前面に少し出ます。オフにすると何も出ませんが、フレームは半分ほどしか折りたためません。
- {{ui:pictureFrame.format}}：13 × 18 cm や A4 などのよく使うサイズ、または{{ui:pictureFrame.artWidth}}と{{ui:pictureFrame.artHeight}}を入れる{{ui:pictureFrame.formatOwn}}。{{ui:pictureFrame.overlap}}は、フレームが前面で写真のふちにかぶさる幅です。{{ui:pictureFrame.swap}}で、縦向きの写真を横向きに、またはその逆にできます。壁掛けは上側のままなので、横向きの写真では長辺に付きます。いちばん上の{{ui:prop.length}}、{{ui:prop.width}}、{{ui:prop.height}}はフレーム全体の外寸です。変えると、できあがったフレームが枠や鍵穴ごと引き伸ばされるだけです。{{ui:pictureFrame.artWidth}}と{{ui:pictureFrame.artHeight}}を変えると、フレームが作り直されます。
- {{ui:pictureFrame.glass}}、{{ui:pictureFrame.artThickness}}、{{ui:pictureFrame.backerThickness}}で欠き込みの深さが決まります。{{ui:pictureFrame.mat}}をオンにすると写真の前にマットが入ります。{{ui:pictureFrame.matBorder}}は写真のまわりに見えるマットの幅で、フレームもその分大きくなります。
- {{ui:pictureFrame.outline}}：{{ui:pictureFrame.outline.rect}}、{{ui:pictureFrame.outline.rounded}}（{{ui:pictureFrame.cornerRadius}}つき）、{{ui:pictureFrame.outline.arch}}、{{ui:pictureFrame.outline.oval}}。
- {{ui:pictureFrame.profile}}：{{ui:pictureFrame.profile.flat}}、{{ui:pictureFrame.profile.bevel}}、{{ui:pictureFrame.profile.rising}}、{{ui:pictureFrame.profile.cove}}、{{ui:pictureFrame.profile.bead}}、{{ui:pictureFrame.profile.ogee}}、{{ui:pictureFrame.profile.steps}}、{{ui:pictureFrame.profile.astragal}}、{{ui:pictureFrame.profile.channel}}。{{ui:pictureFrame.profileWidth}}と{{ui:pictureFrame.profileHeight}}は枠の大きさ、{{ui:pictureFrame.relief}}は形の深さです。{{ui:pictureFrame.edgeBreak}}は見えている2本の角のとがりを取ります。
- {{ui:pictureFrame.edge}}：{{ui:pictureFrame.edge.plain}}、{{ui:pictureFrame.edge.waves}}、{{ui:pictureFrame.edge.scallops}}、{{ui:pictureFrame.edge.pearls}}、{{ui:pictureFrame.edge.zigzag}}。{{ui:pictureFrame.edgeAmplitude}}と{{ui:pictureFrame.edgePitch}}も設定できます。模様はフレームを一周してきれいにつながるように間隔が調整されます。
- {{ui:pictureFrame.hangers}}：{{ui:pictureFrame.hangers.center}} または {{ui:pictureFrame.hangers.two}} で、上辺の裏に鍵穴形の溝を彫ります。頭が 8 mm までの釘やねじを壁に打ち、頭を丸い穴に通して額を下へすべらせます。溝はプリントベッド側に開くので、額は引き続きサポートなしで印刷できます。
- {{ui:pictureFrame.turnButtons}}：{{ui:pictureFrame.turnButtons.one}} または {{ui:pictureFrame.turnButtons.two}} を選ぶと、裏板を接着せずに押さえる小さな回転留め具が裏面に付きます。留め具は枠と一緒にその場で印刷され、それぞれ段差の横のくぼみに収まっています。ガラス、写真、裏板を入れたら各留め具を 90 度回して裏板にかけます。写真を取り出すときは戻します。

設定の下の行には、ガラス・マット・裏板の最大サイズ、写真の見える範囲、欠き込みの深さが表示されます。欠き込みに枠より大きな場所が必要なときは、枠が高く、または広く作られ、そのこともこの行に表示されます。

造形台より大きなフレームは、フレームの設定の下にある{{ui:pictureFrame.split}}で、{{ui:editor.tool.split}}が{{ui:split.modeFit}}で開きます。造形台に収まるピースに切り、コネクターでつなぎます。ボタンの上の行に、フレームがそのまま収まるか、いくつのピースに切るかが表示されます。外縁がプレーンなフォトフレームは正確なボディです。フィレット、面取り、穴あけに対応し、STEP エクスポートにも入ります。外縁に模様のあるフレームはメッシュのまま残り、グループ化や切り抜き、STL・3MF へのエクスポートができます。

上辺の中央にハンガーが1つある場合、ベッドに余裕があれば切断位置が鍵穴スロットの少し横にずれるため、両方のピースにコネクターが付き、スロットも切られずに残ります。

## リトファン

{{ui:shape.lithophane}}は、写真を薄い板に変えます。板の厚さは画像の濃淡に合わせて変わり、光にかざすと写真が浮かび上がります。ライブラリの{{ui:library.section.decorative}}にあります。印刷するときの向きのまま立っていて、自分の写真を選ぶまではサンプル画像が表示されます。

- **{{ui:lithophane.photoCard}}：** {{ui:lithophane.load}} で JPG、PNG、WebP のファイルを開きます。画像の上にドロップすることもできます。この画像は、印刷したものに光を当てたときの見え方を厚さから計算したものなので、印刷する前に仕上がりを確かめられます。その下に{{ui:lithophane.turn}}、{{ui:lithophane.mirror}}、{{ui:lithophane.invert}}があり、続いて{{ui:lithophane.zoom}}、{{ui:lithophane.brightness}}、{{ui:lithophane.contrast}}、{{ui:lithophane.sharpness}}があります。写真の一部が切り取られているときは、画像をドラッグして見せる部分を選びます。写真はグレーにして、長いほうの辺が最大 1024 点の大きさでデザインに保存されるので、あとから何でも変えられます。
- **{{ui:lithophane.form}}：** {{ui:lithophane.form.flat}}は、スタンド、窓辺、フォトフレームに向いています。{{ui:lithophane.form.curved}}は、支えがなくても自分で立ちます。どこまで回り込むかは{{ui:lithophane.angle}}で決めます。{{ui:lithophane.form.lamp}}はぐるりと一周し、{{ui:lithophane.form.lantern}}は角の丸い 4 つの面でできています。ランプには、{{ui:lithophane.count}}で決めた回数だけ写真が並びます。{{ui:lithophane.seam}}が写真どうしを区切り、0 にすると写真がなめらかにつながります。{{ui:lithophane.taper}}で、ランプの上を細くしたり広げたりできます。
- **{{ui:lithophane.format}}：** 写真全体が見えているあいだは、幅と高さが連動します。一覧にはよく使う写真サイズが並んでいて、同じサイズの{{ui:shape.pictureFrame}}に入ります。縦横比が違うと、写真の一部が切り取られます。{{ui:lithophane.wholePhoto}} を押すとまた全体が見えます。写真カードの{{ui:lithophane.fit.whole}}を選ぶと、サイズはそのままで、かわりに縁が広くなります。
- **{{ui:lithophane.thicknessSection}}：** {{ui:lithophane.thinnest}}は写真の白、{{ui:lithophane.thickest}}は写真の黒にあたります。{{ui:lithophane.tone.light}}を選ぶと、光を当てた画像が写真と同じように見えるように、layerling が厚さを決めます。{{ui:lithophane.translucency}}は、フィラメントが光をどれだけ通すかです。印刷したものの中間の濃さがプレビューより暗くなるときは、この値を少し下げてください。
- **{{ui:lithophane.glow}}**がオンのときは、写真カードの画像と同じように、リトファンも光を当てた状態で表示されます。オフにするとレリーフが見えます。

{{ui:lithophane.addStand}}、{{ui:lithophane.addBase}}、{{ui:lithophane.addFrame}}のボタンを押すと、ぴったり合うパーツが、そのまま印刷できる状態で横に置かれます。平らなリトファンには、少し後ろに傾いた溝のある{{ui:shape.lithophaneStand}}が付きます。ランプには、ランプの壁がはまる溝と、LED ティーライト用のくぼみのある台座が付きます。{{ui:lithophaneStand.light}}では、かわりに E27 か E14 のソケットを選べます。その場合、台座は中空になって後ろにケーブルの出口が付き、上下逆にして印刷します。フォトフレームは、ガラスと裏板なしで、回転留め具で板を押さえます。

**印刷：** リトファンは寝かせずに、立てて印刷してください。立てて印刷したときだけ、濃淡が段にならず、きめ細かく出ます。白いフィラメント、インフィル 100 %、積層ピッチ 0.12 mm 以下で、ブリムを付けてゆっくり印刷します。ランプには LED のライトだけを使ってください。ろうそくや熱くなる電球は、プラスチックを溶かします。

写真の表面は、たくさんの小さな三角形でできたメッシュです。細かさは{{ui:lithophane.detail}}で決めます。グループ化や切り抜きができ、STL や 3MF にエクスポートできます。スタンドとフォトフレームは、エッジツールや STEP に使える正確なボディです。

{{ui:prop.vaseLamp}}も、どの形でも、壁そのものに写真を入れられます。やり方は{{ui:shape.vase}}の節で説明しています。

## 模型の家のための建物パーツ

模型の家や鉄道模型のレイアウトに使うドア、窓、お店の正面、屋根窓、えんとつ、ガーゴイル、看板は、ライブラリの{{ui:library.section.architecture}}にあり、スタイルごとにタイルが 1 つあります。タイルはそのスタイルのパーツを 1 つ入れます。パーツのカードの{{ui:archPart.model}}で 62 個のパーツのどれでも選べ、{{ui:archPart.style}}や{{ui:archPart.search}}に入れたことばでしぼりこめます。パーツは設定から作られるので、いつでもすべてを変えられます。

![鉄道模型の家用の建築パーツ、調整できるアーチ窓。カードにはパーツ検索、スタイル、パーツ一覧、切り抜きボタンがあります。](shot:arch-part)

- {{ui:archPart.width}}と{{ui:archPart.height}}は、パーツをその大きさで作り直すので、アーチやレンガの形はくずれません。ハンドルを引っぱると、のびるだけです。
- {{ui:archPart.scale}}は、パーツを作る鉄道模型の縮尺を決めます。O、H0、TT、N のほか、{{ui:archPart.scaleOwn}}で 1:100 などの縮尺も入力できます。カタログは O（1:45）でかかれています。ほかの縮尺では{{ui:archPart.width}}、{{ui:archPart.height}}、{{ui:archPart.relief}}がいっしょに小さく、または大きくなり、次にライブラリから取り出すパーツも同じ縮尺で始まります。{{ui:inspector.keepProportions}}をオンにすると、{{ui:archPart.width}}を変えたときに{{ui:archPart.height}}と{{ui:archPart.relief}}もいっしょに変わり、逆も同じです。入力欄で [[Shift]]+[[Enter]] を押すと、その1回の変更だけ同じようになります。
- その下の行には、このパーツにあるものが出ます。{{ui:archPart.relief}}、分け方（格子、パネル、板）、{{ui:archPart.arch}}、屋根窓の{{ui:archPart.roofAngle}}、看板の{{ui:archPart.text}}、スモークジェネレーター用の{{ui:archPart.hollow}}と{{ui:archPart.smokeDia}}、うしろから透明なフィルムを入れるための{{ui:archPart.openPanes}}です。
- {{ui:archPart.bevel}}：窓台や出っぱりの下がななめになっているので、パーツはサポートなしで印刷できます。
- {{ui:archPart.barWidth}}（桟のある窓とドア）：桟の太さです。自分で値を決めないとサイズに合わせて決まり、小さな窓では細くなります。0.4 mm ノズルなら 0.8〜1 mm にすると、12 × 8 mm の窓でも印刷できます。窓を小さくするときは {{ui:archPart.width}} と {{ui:archPart.height}} を使ってください。枠を引っぱると桟も一緒に伸び縮みします。
- {{ui:archPart.textBothSides}}（吊り看板）：文字が看板の両面に入り、通りのどちら側からも読めます。看板は今まで通り横向きに寝かせてサポートなしで印刷できます。

タイルの角の数字は、そのスタイルのパーツ数です。タイルにポインターを重ねると、全 62 個と並べて表示されます。

鉄道模型の擁壁のような、くぼみのあるレンガ壁には、{{ui:archPart.cat.klinker_stadthaus}} に窓のない部品が 2 つあります。

- **Brick Arch (Rowlock)**：小口を立てて並べたレンガのアーチで、**Brick Rings** で 1〜3 重にできます。{{ui:archPart.width}} はくぼみの幅、{{ui:archPart.height}} は開口がアーチの乗る上の角からどれだけ立ち上がるかで、リングはその外側を回ります。高さが幅の半分なら半円アーチ、それより低ければ平たいセグメンタルアーチ、高ければ尖りアーチになります。{{ui:archPart.addCutout}} はくぼみのアーチ形の上部を {{ui:archPart.wall}} の深さの穴として本来の位置に置きます。壁とグループ化すると、くぼみの上が丸くなります。
- **Brick Capping Course**：壁の上端に載せる笠木で、[[C]] でそこへ置きます。**Length** は壁に沿った長さ、{{ui:archPart.height}} は壁の厚さ、{{ui:archPart.relief}} は 1 段の高さです。**Brick Courses** で段数を決めます。各段は半レンガずつずれ、最上段は立てたレンガです。

新しいパーツは、接着する面を下にしてあおむけに寝ています。これがいちばんきれいに印刷できる向きでもあります。壁の上へ動かすと、パーツは壁の上にまっすぐ立って置かれます。新しいシェイプがいつもポインターの下の面に置かれるのと同じです。すでにあるパーツは [[C]] でそこへ動かせます。屋根窓も同じように、かたむいた屋根の上に置かれます。つり看板とえんとつには、{{ui:archPart.pose}}に{{ui:archPart.posePrint}}もあります。

先にパーツを置いてから、壁に表面テクスチャを付けます。レンガ、石、板、木組みは、壁の上のどのパーツのまわりでも{{ui:archPart.clearance}}だけ外側できれいに止まり、パーツはなめらかな台の上にのります。{{ui:archPart.smoothTexture}}で、1 つのパーツだけこれを切れます。あとでパーツを動かしたときは、テクスチャを作り直してください。

{{ui:archPart.addCutout}}は、パーツのうしろに必要な開口を、穴としてその本来の位置に置きます。明かりのための窓ガラスのうしろの開口、屋根窓の下の開口、中が空のえんとつが屋根をつきぬける煙の通り道などです。{{ui:archPart.wall}}で、どこまで深くとどくかを決めます。壁や屋根とグループ化すると、そこに穴があきます。

{{ui:inspector.separateParts}} は建物パーツを色ごとに一つのボディへ分解します：枠、扉、鏡板、ガラス、看板、文字。各パーツは元の位置に、その部分の色のまま残るので、色を変えたり、独自のテクスチャを付けたり、扉にヒンジを付けたり、ガラスや文字を別のフィラメントで印刷したりできます。つながっていた所ではパーツがまだ重なっているので、合わせると元のパーツになります。分解したパーツは設定を失うので、先にサイズを決めてください。

### ステップごとに：窓のあるレンガの壁

1. 壁にする{{ui:shape.box}}を入れて、たとえば 100 × 4 × 70 mm にします。
2. ライブラリで{{ui:library.section.architecture}}を開き、窓を壁の正面へドラッグします。窓は背中を壁につけて、壁の上にまっすぐ立ちます。
3. 好みで、窓のカードの{{ui:archPart.model}}で別のパーツを選び、{{ui:archPart.width}}と{{ui:archPart.height}}を決めます。
4. 家の中に明かりを入れるなら、{{ui:archPart.wall}}を壁の厚さ（ここでは 4 mm）にして、{{ui:archPart.addCutout}}をクリックします。壁と切り抜きを選んで{{ui:editor.tool.group}}（[[Ctrl]]+[[G]]）をクリックすると、壁の窓ガラスのうしろに開口ができます。
5. 壁を選び、{{ui:inspector.surfaceTexture}}を開いて{{ui:surfaceTexture.bricks}}を選びます。レンガは窓のまわりで止まり、窓をはりつけるためのなめらかな台が残ります。
6. 窓は新しいパーツと同じようにあおむけで印刷し、台の上に接着します。または、壁をあおむけに寝かせて、窓を壁といっしょに印刷します。ななめの窓台にサポートはいりません。

### 家の屋根

{{ui:shape.houseRoof}}は、模型の家にそのまま使える屋根です。{{ui:library.section.architecture}}にあります。平らな底面で寝ているのでサポートなしで印刷でき、壁の上に載せます。{{ui:houseRoof.type}}では、{{ui:houseRoof.type.gable}}、{{ui:houseRoof.type.hip}}（正方形の家ではピラミッド形）、{{ui:houseRoof.type.halfHip}}、下部が急な{{ui:houseRoof.type.gambrel}}と{{ui:houseRoof.type.mansard}}、{{ui:houseRoof.type.shed}}を選べます。

![6 種類の屋根を並べたところ。](shot:house-roofs)

壁の外側で測った家の大きさを{{ui:houseRoof.length}}と{{ui:houseRoof.width}}に入力します。{{ui:houseRoof.overhang}}が四方に加わり、{{ui:houseRoof.pitch}}で高さが決まります。ハンドルでも大きさを変えられ、そのときは勾配が合わせて変わります。

屋根は中まで詰まっています。中に明かりを入れるには、底面を開けて{{ui:editor.tool.hollow}}を使います。{{ui:inspector.surfaceTexture}}の{{ui:surfaceTexture.roof}}でこけら板や瓦を葺くことができ、ドーマーや煙突は斜面に載ります。

### 窓枠

{{ui:shape.windowFrame}} は、同じ大きさの開口を持つ平らな枠で、ミリ単位で寸法を決められます。N ゲージの事務所の窓、工場の窓の列、桟の入った窓などに使えます。{{ui:library.section.architecture}} にあります。{{ui:prop.width}} と {{ui:windowFrame.windowHeight}} が窓の外寸、{{ui:windowFrame.depth}} がその厚さです。印刷するときと同じく、背を下にして置かれます。

- {{ui:windowFrame.columns}} と {{ui:windowFrame.rows}}：3 と 1 で横に 3 つ、1 と 3 で縦に 3 つ、2 と 3 で 6 枚ガラスの窓になります。
- {{ui:windowFrame.border}} は開口のまわりの幅、{{ui:windowFrame.divider}} は開口のあいだの桟の幅です。

開口は残りを分け合い、すべて同じ大きさになります。{{ui:windowFrame.divider}} の下の行に各開口の内寸が出ます。数値に余裕がないときは、いくつ入るかを示し、入るまで枠は閉じたままです。縁や桟が 0.4 mm（一般的なノズルの 1 本の線）より細いときも警告します。あとで入力やハンドルで大きさを変えても、縁と桟の幅は変わりません。

例：18 × 8 mm、横に 3 つの開口、縁 1 mm、桟 0.8 mm なら、開口は 4.8 × 6 mm です。

### 背かご付きはしご

{{ui:shape.cagedLadder}} は、模型のサイロ、タンク、工場向けの背かご付き固定はしごで、ミリ単位の寸法から作られます。{{ui:library.section.architecture}} にあります。壁を背にして立ち、ひとつにつながったボディになります。{{ui:cagedLadder.height}} ははしごの高さで、高くすると踏み桟が増え、{{ui:cagedLadder.cageEnd}} もいっしょに上げると背かごの輪も増えます。{{ui:cagedLadder.cage}} で背かごの有無を切り替えます。輪は両端と、その間に均等に並びます。

{{ui:cagedLadder.firstRung}} の下の行に、内幅、踏み桟と輪の数、壁からの奥行が表示され、収まらないものや 0.4 mm より細いものがあると警告します。

例: 高さ 45 mm、幅 4.8 mm、支柱と踏み桟 0.65 mm、3 mm から 3 mm ごとの踏み桟で 14 本、内幅 3.5 mm。15〜42 mm の背かごで輪の間隔を最大 9 mm にすると、輪は 15、24、33、42 mm に付きます。

### 玄関階段

{{ui:shape.entryStairs}}は、模型の建物の高い位置にある扉の前に置く、踊り場付きの短い階段です。ミリ単位の寸法から作られます。{{ui:library.section.architecture}}にあります。壁を背にして立ち、ひとつにつながった形になるので、別部品として印刷して扉の前に貼れます。{{ui:entryStairs.rise}}は踊り場、つまり敷居の高さです。{{ui:entryStairs.risers}}を増やすと一段ずつ低く、階段は長くなりますが、踊り場の高さは変わりません。

{{ui:entryStairs.style}}はコンクリート(閉じた段)か木製(2本の側桁の間に板)です。{{ui:entryStairs.railing}}は上る向きで見て左、右、両側に支柱と手すりを付け、各段に支柱が1本立ちます。{{ui:entryStairs.landing}}の下の行に、蹴上げの高さ、全幅、壁からの出が表示されます。

例(Nゲージ):敷居まで3.6 mmを3段、有効幅6.5 mm、踏面1.3 mm、踊り場4 mmで、蹴上げ1.2 mmが3段、壁から6.6 mmになります。4段にしても踊り場は3.6 mmのままです。

### グレーチング床の足場

{{ui:shape.gratingPlatform}}は、模型の工場や産業建築のための踊り場や通路で、床は鋼製のグレーチング、まわりに手すりが付きます。背かご付きはしごや玄関階段とよく合います。{{ui:library.section.architecture}}にあります。印刷するときと同じく平らに置かれ、ひとつにつながった形になります。{{ui:gratingPlatform.length}}、{{ui:gratingPlatform.width}}、{{ui:gratingPlatform.thickness}}、{{ui:gratingPlatform.frame}}で床を決めます。枠の内側はグレーチングが自動で埋めます。

![鉄道模型用の 3 つの部品。背かご付きはしご、玄関階段、手すりの付いたグレーチング床の足場です。](shot:model-railway-parts)

{{ui:gratingPlatform.grating}}は、板の上のレリーフ(バーが深さ{{ui:gratingPlatform.reliefDepth}}の埋まった下地の上に立ちます。とても小さな縮尺向け)か、開口(バーの間に本当のすき間があり、どのバーも枠につながります)です。切り替えても、外形、上面、手すりは変わりません。主バーは均等に並ぶので、すき間はどれも{{ui:gratingPlatform.gap}}以上になります。{{ui:gratingPlatform.barsAlong}}で模様を90°回せます。{{ui:gratingPlatform.minimum}}の下の行に、バーの本数、実際のすき間、クロスバーの間隔が表示されます。開いたグレーチングのバーやすき間、または手すりが印刷の最小値より細いときは注意が出ます。

辺ごとに手すりのスイッチがあります。{{ui:gratingPlatform.postSpacing}}は支柱の間隔の上限です。{{ui:gratingPlatform.midrail}}と{{ui:gratingPlatform.toePlate}}で、中ほどの横桟と足もとの板を加えます。{{ui:gratingPlatform.opening}}は、はしごや階段のために一つの辺の手すりにすき間を空け、その両側に支柱を立てます。{{ui:gratingPlatform.openingOffset}}は、前と後ろの辺では左端から、左と右の辺では後ろ端から測ります。

例(Nゲージ):12 × 8 mm、枠0.8 mm、4つの辺すべてに手すり、左の辺の角から2 mmの位置に4 mmの開口(短い辺の中央)。主バー0.3 mm、すき間0.5 mm以上で、バーは7本、すき間は0.54 mmになります。クロスバーの間隔を1.5 mm以下にすると6本になり、間隔は1.49 mmです。

### トラス鉄塔

{{ui:shape.latticeTower}}は、ジオラマ用のアンテナ塔のパーツです。{{ui:library.section.architecture}}の中にあります。{{ui:latticeTower.part}}で、{{ui:latticeTower.section}}、アンテナのパイプ用スリーブが付いた{{ui:latticeTower.top}}、{{ui:latticeTower.basePlate}}、{{ui:latticeTower.topPlate}}から選びます。実物の塔では脚の間隔が 30 cm のものが多く、縮尺 1:10 なら{{ui:latticeTower.face}}は 30 mm です。

![ベースプレート、セクション、トップを組み合わせたアンテナマストと単体パーツをビルドプレート上に並べ、右側にトラス鉄塔の設定を表示した画面。](shot:lattice-tower)

{{ui:latticeTower.plan}}、{{ui:latticeTower.face}}、{{ui:latticeTower.leg}}、ピンが同じパーツは積み重ねられます。下のパーツの脚の上にあるピンが、次のパーツの下の穴に入ります。ベースプレート、好きな数の中間部、頂部を印刷して組み立ててください。{{ui:latticeTower.pin}}を 0 にするとピンと穴がなくなります。

鉄道模型では、まず{{ui:archPart.scale}}を選びます。タワーのすべての寸法が合わせて変わり、{{ui:latticeTower.play}}と{{ui:latticeTower.bolt}}だけはそのままです。次に、欲しい寸法を「実物の寸法÷縮尺」で入力します。N なら、たとえば `50ft/160` です。小さな縮尺では棒が細すぎて印刷できないため、{{ui:latticeTower.minRod}}が 0.8 mm になります。塔は実物より少し太めになり、脚にピンの入る余裕はありません。

{{ui:latticeTower.bracing}}で脚のつなぎ方を決めます。区画は均等に並び、{{ui:latticeTower.bay}}より高くなることはありません。{{ui:latticeTower.end}}を大きくすると、脚の両端に何もない部分が残り、たとえば基礎に埋め込めます。

デザイン上で組み立てるには、パーツを中央でそろえ、それぞれの足元が下の脚の上端に載るまで持ち上げます。するとピンが穴に収まります。

上に向かって細くなる塔にするには、中間部か頂部で{{ui:latticeTower.faceTop}}を{{ui:latticeTower.face}}より小さくします。その上のパーツでは、この値を{{ui:latticeTower.face}}にします。脚が 3 本の場合、このようなパーツの中心は上下にそろわないので、{{ui:mate.mode.point}}で組み合わせてください。

{{ui:latticeTower.part}}の{{ui:latticeTower.wallBracket}}は塔を壁に固定します。2つのリングが2本の脚にはまり、2本のねじで帯板を壁に留めます。{{ui:latticeTower.reach}}は脚の中心までの距離です。寝かせたまま印刷します。取り付ける場所は2つの中間部がつながる所です。リングを上から脚に通し、それから次の中間部を載せてください。両方の{{ui:latticeTower.end}}の合計は{{ui:latticeTower.bracketHeight}}より大きくする必要があります。上に向かって細くなる塔では、ブラケットの{{ui:latticeTower.face}}をその接続部での塔の値に合わせてください。リングがきついときは{{ui:latticeTower.play}}を大きくします。

## パイプクランプ

{{ui:shape.pipeClamp}}はパイプや棒を包み、ねじとナットで締め付けるクランプです。{{ui:library.section.connections}}にあります。印刷時の向きで平らに置かれ、パイプ軸が垂直、ねじ軸が水平になります。

![一体型のパイプクランプ。片方の耳の部分にナット用のくぼみがあります。](shot:pipe-clamp)

- {{ui:pipeClamp.parts}}で{{ui:pipeClamp.onePiece}}と{{ui:pipeClamp.twoHalves}}（反対側にもスリットとねじが付いた2分割型）を切り替えます。{{ui:pipeClamp.strap}}は壁付け用の平らな耳が2つ付いた半リングを作り、貫通穴と任意のザグリを備えます（ナットポケットなし、単管専用）。{{ui:pipeClamp.singleEar}}をオンにすると、片側だけに耳が付いた片サドルになります。{{ui:pipeClamp.slots}}（パイプ1本用のみ）をオンにすると、穴の内側に幅全体にわたって細いスリットが入り、太いパイプに被せるときもリングは無理な力がかからずにたわみます。{{ui:pipeClamp.slotWidth}}、{{ui:pipeClamp.slotPitch}}、{{ui:pipeClamp.slotDepth}}で調整でき、外側の壁は常に1.2 mm以上残ります。 {{ui:pipeClamp.pClip}} はケーブルやパイプをほぼ一周する薄いバンドで、同じ側に丸いタブを {{ui:pipeClamp.gap}} だけ離して上下に重ね、1本の壁ねじで両方のタブを通して壁に固定します（パイプ1本のみ、座ぐり・ナットポケットなし）。
- {{ui:pipeClamp.spacer}}（{{ui:pipeClamp.strap}}のときのみ）をオンにすると、サドルと壁の間に入る別体のプレートが追加され、パイプが{{ui:pipeClamp.spacerThickness}}の分だけ壁から離れます。外形とねじ穴はサドルと同じで、そのまま印刷できるようにサドルの横に並びます。その分だけ長いねじを選んでください。
- {{ui:pipeClamp.diameter}}、{{ui:pipeClamp.play}}、{{ui:pipeClamp.wall}}でリングを決め、{{ui:pipeClamp.widthAlongPipe}}が高さになります。
- {{ui:pipeClamp.gap}}は締め付けるスリットで、{{ui:pipeClamp.screwSize}}はM3〜M8の下穴・座ぐり・ナットポケットを選びます。
- {{ui:pipeClamp.earLength}}はリング外側から耳を延ばし、ワッシャー用の余裕を作ります（{{ui:pipeClamp.pClip}}には適用されません）。穴は中央に保たれ、ねじとポケットに必要な長さより短くなることはありません。
- {{ui:pipeClamp.sinkHead}}と{{ui:pipeClamp.nutPocket}}は個別にオフにできます。
- {{ui:pipeClamp.diameter2}}を0より大きくすると、最初のリングの隣に独自の直径の2つ目のリングが付き、2本のパイプを並べて留められます。一体型では各リングが自分の端に専用のスリットとねじを持ち、2分割型では1本のスリットが両方のリングを貫き、両端にねじが付きます。{{ui:pipeClamp.screwRows}}は幅の広いクランプにねじを並べて追加します。幅はそれに合わせて広がります。

{{ui:pipeClamp.parts}}の下の行に、合うねじ（ISO 4762）とナットが表示されます。サドルや Pクリップでは、合う壁用ねじが表示されます。{{ui:pipeClamp.widthAlongPipe}}は、入力欄の下に表示されるねじ頭やナットポケットが収まる最小幅で止まるため、ボディが閉じたまま保たれます。

## 鍵穴ハンガー

{{ui:shape.keyhole}} はフォトフレームの鍵穴スロットを独立した穴にしたものです。どんな部品でも壁の釘やねじに掛けられます。{{ui:library.section.holes}} にあります。下向きに開いています：ビルドプレートに寝かせた部品の背面に、底面をプレートに合わせて入れてください。ねじの頭を丸い穴に通し、部品を下へずらすと、頭が縁の奥に掛かります。

- {{ui:prop.keyholeHead}} は頭を通す丸い穴で、縁の奥の空洞も同じ幅です。{{ui:prop.keyholeLength}} は鍵穴全体の長さで、丸い穴の端から溝の端までです。
- {{ui:prop.keyholeShank}} はねじの軸が通る細い溝、{{ui:prop.keyholeLip}} は頭が掛かる縁、{{ui:prop.keyholeDepth}} はポケットの深さです。その上に少なくとも 1.5 mm の材料を残してください。

上から見ると溝は手前から奥へ向いています：部品を吊るしたときの上側に溝が向くよう、形を回してください。空洞の平らな天井は短いブリッジなので、サポートなしで印刷できます。

![穴としての鍵穴ハンガー。プロパティに頭穴、スロット長、軸スロット、リップが並びます。](shot:keyhole)

## ブロック

{{ui:library.section.bricks}} には、手持ちのブロックのポッチにはまるブロックがあります。プレート、ブロック、タイル、基礎板、スロープ、丸ブロック、コーン、コーナープレート、アーチ、穴あきブロックです。各項目は出発点で、プロパティからどんなサイズにもできます。パーツは、このシステムが数十年使ってきた寸法で作られます。ポッチ間隔は 8 mm、プレートの高さは 3.2 mm、ブロックの高さはプレート 3 枚分です。作られるのはシンプルな部品だけで、ポッチの文字やメーカー名はありません。

![スタッド付きプレートの上の 2 × 4 ブロックと、その設定：タイプ、よく使うサイズ、スタッド数で数える長さと幅、プレート数で数える高さ。](shot:building-bricks)


{{ui:library.section.bricksBuild}}: {{ui:brick.type.window}}, {{ui:brick.type.door}}, {{ui:brick.type.fence}}. {{ui:library.section.bricksMotion}}: {{ui:brick.type.gear}}, {{ui:brick.type.wheel}}. {{ui:library.section.bricksHinge}}: {{ui:brick.hingeNote}} 歯車と車輪は、十字穴に通した手持ちの十字軸で回ります。歯車は大きさ1ポッチあたり8歯なので、2つの歯車は、軸の間隔が両方の大きさの合計の半分のときにかみ合います。3ポッチの歯車どうしなら3ポッチです。歯車と車輪は寝かせて印刷します。歯車では、{{ui:prop.boreRotation}} で歯の位置を変えずに十字穴を度単位で回転でき、横のボタンをクリックするだけで半歯分のオフセットを設定できます。

{{ui:library.section.bricksAdapter}}: 自分の形状をブロックに合わせるための3つのパーツです。{{ui:brick.type.studHoles}}と{{ui:brick.type.undersideHole}}は切り抜き用です。形状の平らな底面と同じ高さに置き、一緒にグループ化します。{{ui:brick.type.studHoles}}はポッチごとに1つの穴を開け、斜めの壁の間も含めて、平らな底面ならどこにでも使えます。{{ui:brick.type.undersideHole}}はプレートの空洞全体を一度にくり抜き、チューブを残します。深さは{{ui:brick.plates}}で決めます。{{ui:brick.type.looseStuds}}は平らな上面用です。上に置いて一緒にグループ化すると、そこにブロックをはめられます。{{ui:brick.play}}は3つすべてに効きます。

{{ui:brick.type.axleHole}}: 4つのポッチが集まる所で、軸がプレートを垂直に貫きます。{{ui:brick.type.gutter}}はポッチの代わりに縦の溝があり、{{ui:brick.type.steps}}は後ろへ1列ずつ高くなります。{{ui:brick.type.figure}}は、2つのポッチの上に立つ一体型の小さな人です。{{ui:brick.plates}}で子どもにも大人にもなり、鼻のある側が前です。{{ui:brick.type.movingFigure}}は、同じ人を4つの部品に分けたものです。置かれた向きのまま印刷し、頭と腕をカチッと鳴るまで押し込むと、頭が回り、腕が動きます。{{ui:brick.play}}で関節をゆるくもきつくもできます。通常より大きい人形では、頭の穴が自動的に少し広くなり、頭をはめやすくなります。
お持ちのブロックのスタッドに合います。

- {{ui:brick.type}} はパーツの種類を切り替えます。プレート、ブロック、タイル、基礎板はどれも {{ui:brick.type.block}} で、高さ、ポッチ、裏面だけが違います。
- {{ui:brick.commonSize}} はよく使うサイズをすぐに選びます。{{ui:brick.length}} と {{ui:brick.width}} はポッチの数、{{ui:brick.plates}} はプレートの枚数を数えます。1 がプレート、3 がブロックです。その下の行にはサイズが mm で表示され、スロープでは角度も表示されます。
- {{ui:brick.studs}}：{{ui:brick.studs.none}} はタイル、{{ui:brick.studs.center}} はずらしプレートになります。{{ui:brick.hollow}} は下のポッチをつかむチューブを付けます。オフにすると、基礎板のように裏面が詰まります。
- {{ui:brick.scale}}：{{ui:brick.scale.large}} はすべてを 2 倍に、{{ui:brick.scale.mini}} は半分にします。{{ui:brick.scale.free}}：{{ui:brick.pitchHint}}
- {{ui:brick.play}} はお使いのプリンターに合わせてはめ合いを調整します。まず 2 × 2 のブロックを印刷し、お持ちのブロックに試してください。きつい場合は 0.05 上げ、ゆるい場合は下げます。{{ui:brick.playForAll}}：{{ui:brick.playForAllHint}}
- {{ui:brick.playUnderOwn}}：{{ui:brick.playUnderHint}}値は {{ui:brick.playTubes}} / {{ui:brick.playPins}} で設定します。
- {{ui:brick.playBore}}: {{ui:brick.playBoreHint}} 0 のとき、穴の幅は標準サイズで 4.8 mm です。{{ui:brick.play}} には連動しません。表示するには {{ui:brick.playUnderOwn}} をオンにします。
- {{ui:brick.wall}}：{{ui:brick.wallHint}}標準サイズでは 1.2 mm が一般的で、1.5 mm 以上では壁が下のポッチに触れます。まず 1 個のブロックで試してください。壁が厚いほどブロックを外しにくくなります。{{ui:brick.playForAll}} は壁の厚さも引き継ぎます。
- {{ui:workspace.fitTestMake}}：{{ui:brick.fitTestHint}}

枠は設定に従います。自由サイズ以外では、枠をドラッグしたりサイズを入力したりすると、最も近い整数個のポッチとプレートに合うため、パーツは決して引き伸ばされず他のブロックにもそのままはまります。ブロックはポッチを上にして、サポートなしで印刷してください。

## 矢印

{{ui:shape.arrow}}は、つまみを回す向きなどの方向を示す平らな矢印です。面に置いて、ほかの形と同じように浮き出しや彫り込みにできます。

![まっすぐな矢印と曲がった矢印。曲がった矢印が選択され、その設定が右側に表示されています。](shot:arrow-shape)

- 直線の矢印は長さの方向を指し、{{ui:prop.arrowHeadWidth}}が幅になります。曲線の矢印は円に沿って時計回りに進みます。{{ui:prop.diameter}}は矢先の外縁、{{ui:prop.arrowAngle}}はどこまで回るかです。
- {{ui:prop.arrowShaft}}と{{ui:prop.arrowHead}}で形を決め、{{ui:prop.arrowDouble}}で矢先を両端に付け、{{ui:prop.arrowReverse}}で曲線の矢印の向きを逆にします。

## 卵

{{ui:library.section.basic}}にある{{ui:shape.egg}}は、最初は中身の詰まった卵です。{{ui:prop.eggParts}}では、代わりに中空の 2 つの半分（たとえばイースターにお菓子を隠すため）や、ギザギザのひびを選べます。

- {{ui:prop.width}}と{{ui:prop.height}}は、いつも閉じた卵の寸法です。2 つのパーツを横に並べると、もっと場所を取ります。{{ui:prop.eggWidest}}は、底からどの高さで卵が最も太くなるかを決めます。{{ui:prop.eggBase}}があると安定して立ちます。ないと、一体の卵はビルドプレートにほとんど触れません。{{ui:prop.eggHole}}は先端を通るひも用の穴で、一体の卵では下まで貫通します。
- 2 つの半分は最も太い位置で分かれます。{{ui:eggParts.screw}}：ねじで留まります（{{ui:prop.pitch}}でねじ山の粗さが決まります）。{{ui:eggParts.slip}}：摩擦で留まります。{{ui:eggParts.click}}：突起が溝にパチンとはまります。このような卵は幅 20 mm 以上、高さ 30 mm 以上で、それより小さい卵はこの大きさまで拡大されます。
- {{ui:eggParts.hinge}}：卵が箱のように開閉します。2つの半分を並んだ向きのまま印刷し、組み合わせてから、1.75 mm フィラメントをピンとしてヒンジに通します。必要な長さは{{ui:prop.eggParts}}の下に表示されます。前側では突起がパチンとはまり（きつさは{{ui:prop.eggBead}}で調整）、その上の小さなつまみで開けます。首の長さはここでは固定です。
- {{ui:prop.eggNeck}}は下半分が上半分に入る深さで、首が長いほどしっかり留まります。{{ui:prop.bearingClearance}}は両者の片側のすき間です。きつければ大きく、ゆるければ小さくします。新しい卵では、はめあいテスト（3D プリントの準備の章にあります）でプリンターの誤差を測ってあるときはその値から始まり、測っていなければ 0.2 mm から始まります。差し込み式の半分どうしは摩擦だけで留まるため、その半分の値から始まります。はめ込み式の固さを決めるのはすき間ではなく{{ui:prop.eggBead}}です。はまらなければ小さく、外れやすければ大きくします。
- {{ui:eggParts.crack}}：溝が卵のまわりをジグザグに一周します。{{ui:prop.eggCrackWidth}}と{{ui:prop.eggCrackDepth}}で調整します。{{ui:eggParts.broken}}：ギザギザの縁が互いにかみ合う、中空の 2 つの殻です。殻どうしを留める仕組みはありません。どちらの場合も、{{ui:prop.eggTeeth}}、{{ui:prop.eggToothHeight}}、{{ui:prop.eggCrackAt}}でひびの形が決まります。
- 卵は大きさに応じた辺の数で描かれます。{{ui:prop.sidesFollowSize}}をオフにすると、{{ui:prop.sides}}を 32 から 512 まで 4 刻みで自分で設定できます。この値は周囲と下から上への両方に使われます。互いにはまり合う半分どうしは、間のすき間を保つため、大きさに必要な細かさより粗くはなりません。正確なボディは常に丸いままです。

半分や殻は、すぐ印刷できるように横に並びます。{{ui:inspector.separateParts}}で 2 つのオブジェクトになります。どちらもすでに中空で、厚さは{{ui:prop.bentTubeWall}}で決まります。どの形でも卵は正確なボディで、STEP エクスポートでもそのように書き出されます。一体の卵は{{ui:editor.tool.hollow}}で中空にします。ひびがある卵で壁を{{ui:shell.direction.inward}}作ると、三角形のメッシュになります。 {{ui:prop.eggPointedCeiling}} は既定でオンになっており、内側が先端に向かってすぼまるため、丸い端をサポートなしでプリントできます。オフにすると外側と同じ丸い空洞になります。幅が広くて低い卵にはこれほど急な天井の余地がなく、サポートが必要になることがあります。以前のバージョンの卵も同じです。

![手前は、ねじで合わさる 2 つの半分からなる卵、その奥はギザギザのひびが入った一体の卵。横の設定には幅、高さ、パーツ、最も太い位置があります。](shot:egg)

中空の半分と割れた殻では、{{ui:shell.openWall}} をオンにすると、合わせ目のリング・接合部・ヒンジのナックル・つまみ・平らな底・ひも穴を残したまま、両方の半分にボロノイの透かし穴が開きます。{{ui:shell.openWallCell}}、{{ui:shell.openWallWeb}}、{{ui:shell.openWallShuffle}} で模様を調整でき、{{ui:shell.openWallSupportFree}} は初期状態でオンになっていて印刷時の上向きにセルの頂点をとがらせるため、サポートなしで印刷できます。{{ui:shell.openWall}} をオンにすると、先端まで均一な壁厚になるよう {{ui:prop.eggPointedCeiling}} がオフになります（いつでもオンに戻せます。オンにすると先端近くの内側もサポートなしでプリントできます）。

![ヒンジ付きでボロノイの透かし壁を持つ卵。2つの半分が印刷用に並び、右に設定が表示されています。](shot:egg-open-wall)

## 形材バー

{{ui:library.section.basic}}にある{{ui:shape.profileBar}}は、構造用形材の断面を持つまっすぐなバーで、フレーム、レール、補強に使えます。{{ui:prop.profileBarType}}で断面を選びます：{{ui:profileBar.i}}、{{ui:profileBar.t}}、{{ui:profileBar.u}}、{{ui:profileBar.c}}、{{ui:profileBar.z}}、{{ui:profileBar.l}}、{{ui:profileBar.omega}}、{{ui:profileBar.slotted}}、{{ui:profileBar.insert}}。

- {{ui:prop.width}}と{{ui:prop.height}}は断面の外側の寸法、{{ui:prop.length}}はバーの長さです。{{ui:prop.profileBarWeb}}は立っている部分の厚さ、{{ui:prop.profileBarFlange}}はそれに直交する板の厚さで、{{ui:prop.profileBarRadius}}はその間の角を丸めます。幅と高さが同じI形がH形です。U形ではウェブが底、フランジが両側の壁になります。
- {{ui:profileBar.c}}：{{ui:profileBar.u}}の両側の先が短いリップとして内側に折り返した形で、金属建築の母屋材に使われます。{{ui:prop.profileBarLipLength}}はリップが内側へ伸びる長さで、外側から測ります。リップの厚さは側面と同じです（{{ui:prop.profileBarFlange}}）。リップを下にして立つので、印刷時にブリッジになるのは上面だけです。
- {{ui:profileBar.omega}}：{{ui:prop.profileBarSize}}で35 mmのDINレールを高さ7.5 mmまたは15 mmから選べます。2つのフランジを下にして置かれ、{{ui:prop.profileBarHat}}は盛り上がった部分の外側の幅です。クリップがはまるように{{ui:prop.profileBarFlange}}は元の寸法に近いままにし、荷重がかかる場合は{{ui:prop.profileBarWeb}}を大きくしてください。樹脂は鋼より曲がりやすいためです。
- {{ui:profileBar.slotted}}：{{ui:prop.profileBarSize}}で20、30、40 mmを選べ、各面に溝が付きます。{{ui:prop.profileBarSlot}}、{{ui:prop.profileBarLip}}、{{ui:prop.profileBarBore}}は変更できます。溝の寸法はメーカーごとに違うので、先に使うナットを測ってください。20 × 40 mmでは、長い面に溝が2本ずつ、短い面に1本ずつ付きます。
- {{ui:profileBar.insert}}：{{ui:profileBar.slotted}}の溝に端から差し込み、外面とそろえて溝をふさぎます。{{ui:prop.profileBarSize}}で合わせる形材を選び、{{ui:prop.snapFitClearance}}が各側のすき間です。広い面を下にして置かれるので、サポートなしで印刷できます。ほかの溝には、幅、高さ、2つの厚さを変えて合わせてください。
- {{ui:profileBar.slotted}}の設定にある{{ui:prop.profileBarFill}}は、溝を底まで埋める中実の棒を横に置きます。フレームの大きさと長さに従い、{{ui:prop.profileBarFillPlay}}は各側のすき間です。端から差し込み、サポートなしで印刷できます。フレームを削除しても溝埋めは残るので、単独で印刷できます。ほかの溝にはコピーして使います。
- {{ui:prop.profileBarSnap}}は、外側から溝にはまるカバーです。2本の脚が両側で縁の裏に掛かります。{{ui:prop.profileBarSnapGrip}}は、脚が各縁の裏にどれだけ掛かるかです。端から端へ順に押し込みます。外すときは、カバーと縁の間に小さなドライバーを差し込んで持ち上げます。カバー面を下にしてサポートなしで印刷でき、好きな長さに切れます。
- バーを別のパーツの中で滑らせるには、バーをコピーし、コピーを穴に変えて、そのパーツとグループ化します。{{ui:prop.profileBarClearance}}は穴の断面を各側に広げます。長さは変わらないので、穴の両端をパーツから少しはみ出させてください。

どの断面も正確なボディです。エッジを丸めたり面取りしたりでき、STEP書き出しでもそのまま書き出されます。

![9種類の断面を並べたところ：I、T、U、C、Z、L、DINレール、溝付きフレームと溝カバー。](shot:profile-bar)

![溝付きフレームと、その横に置いた2種類の溝埋め。中実のものと、はめ込むカバーです。](shot:profile-bar-fillers)

## 波板

{{ui:library.section.architecture}} にある {{ui:shape.corrugatedSheet}} は、模型の家や倉庫、小屋の屋根や外壁に使います。{{ui:prop.corrugatedType}} で断面を選びます: {{ui:corrugated.wave}}、{{ui:corrugated.trapezoid}}、{{ui:corrugated.rib}}、{{ui:corrugated.rPanel}}、{{ui:corrugated.agPanel}}、{{ui:corrugated.seam}}。

- {{ui:prop.width}} と {{ui:prop.height}} は断面の外寸、{{ui:prop.length}} は波に沿った長さです。{{ui:prop.corrugatedThickness}} は板そのものの厚さです。
- {{ui:prop.corrugatedPitch}} は山から次の山までの距離です。幅にはいつも整数個の山が入るため、板は合う中で最も近いピッチで作られ、設定の下の行にその値が表示されます。両端は平らに終わるので、2 枚を並べると模様が続きます。
- {{ui:corrugated.rPanel}} と {{ui:corrugated.agPanel}} は、北米の金属製の建物の多くに使われている 2 種類の板です。どちらも実物の比率で始まります。ピッチは R パネルで高さの 9.6 倍 (12 対 1 1/4 インチ)、Ag パネルで 12 倍 (9 対 3/4 インチ) です。板の幅をピッチの整数倍にすると、比率がぴったり合います。
- 小さな波は寝かせたまま印刷できます。大きな波の板は端を下にして立ててください。寝かせると山にサポートが必要です。

板は正確なボディです。穴を開けたりエッジを丸めたりでき、STEP 書き出しでもそのまま書き出されます。

![6 種類の波板を並べたところ: 波形、台形、リブ付き、R パネル、Ag パネル、立てはぜ。](shot:corrugated-sheet)

## 宝石

{{ui:library.section.basic}} の {{ui:shape.gemstone}} は、アクセサリーや装飾用の宝石を作成します。{{ui:prop.gemCut}} で 6 種類のカットを選べます：{{ui:gem.cut.round}}、{{ui:gem.cut.emerald}}、{{ui:gem.cut.princess}}、{{ui:gem.cut.pear}}、{{ui:gem.cut.marquise}}、または滑らかな {{ui:gem.cut.cabochon}}。

- {{ui:prop.gemTable}} で上面テーブルの幅の割合、{{ui:prop.gemGirdle}} で側面の縁の厚み（mm）、{{ui:prop.gemCrown}} でフル形状時のクラウン高さの割合を設定します。
- {{ui:prop.gemFlatBack}} は初期設定でオンになっており、接着やサポートなし造形に適した平底になります。オフにすると尖ったパビリオン付きのフル形状になり、サポート付きまたはテーブル面を下にして造形します。
- ぴったりの石座を作るには、宝石を複製して少し大きくし、穴に変えて土台とグループ化します。

どのカットも正確な CAD ソリッドとして生成され、エッジのフィレットや STEP 書き出しに対応します。

![6 種類のカットを並べたところ。](shot:gemstone)

## 変形できる円柱

{{ui:library.section.basic}}にある{{ui:shape.shapedCylinder}}は、上面と下面をそれぞれ別の量でふくらませたりへこませたりできる円柱です。上から見た形は、だ円、D字形、豆形にもできます。

- {{ui:prop.shapedEdge}}は壁の高さです。{{ui:prop.shapedTop}}と{{ui:prop.shapedBottom}}で両面の中央を動かしても変わりません。中央の上にある点をドラッグすることもできます。
- {{ui:prop.shapedBottomMode}}：{{ui:shapedBottomMode.own}}、{{ui:shapedBottomMode.follow}}（厚さが均一な皿）、{{ui:shapedBottomMode.mirror}}（レンズ）から選びます。
- {{ui:prop.shapedTopRim}}と{{ui:prop.shapedBottomRim}}はふちを丸めます。{{ui:prop.shapedOpening}}を入れるとリングやスリーブになり、{{ui:prop.shapedWall}}はまわり全体で同じです。
- {{ui:prop.shapedSide}}、{{ui:prop.shapedWidest}}、{{ui:prop.shapedFullness}}は輪郭を決めます。100、50、0 でふつうの円またはだ円になります。

正確なボディなので、中空にする、穴として使う、エッジを丸めるといった操作ができ、STEP書き出しでもそのまま書き出されます。

![4つの変形できる円柱：ドーム、皿、リング、豆形。](shot:shaped-cylinder)

## ビー玉レール

{{ui:library.section.systems}}にある{{ui:shape.marbleTrack}}は、ビー玉転がしのコースを作るレールのパーツです。{{ui:marbleTrack.type}}は{{ui:marbleTrack.straight}}か{{ui:marbleTrack.curve}}で、360°を超えるカーブはらせんになります。いくつか印刷してつなぎ合わせてください。

- {{ui:marbleTrack.slope}}はレールの下がり方で、端から端まで一定です。6 % なら 100 mm で 6 mm 下がります。その下の行に、一方の端からもう一方の端までに下がる高さが表示されます。らせんは、ビー玉が上の段の下を通れるだけの勾配で作られます。
- {{ui:marbleTrack.floor}}：ビー玉には{{ui:marbleTrack.round}}、小さな車には{{ui:marbleTrack.flat}}を選びます。車の場合は、車の幅を{{ui:marbleTrack.marble}}に入力してください。
- {{ui:marbleTrack.marble}}、{{ui:marbleTrack.play}}、{{ui:marbleTrack.wall}}で断面が決まります。断面は勾配に関係なく両端で垂直に立つので、この3つの値が同じパーツなら、直線とカーブ、丸と平らのどの組み合わせでもつながります。
- {{ui:marbleTrack.pinHole}}は両端に2つずつあく穴です。短く切った 1.75 mm のフィラメントを差し込んで、2本のレールをつなぎます。穴の深さは設定の下の行に表示されます。プリンターで小さな穴がきつめに仕上がる場合は、少し大きくしてください。
- {{ui:marbleTrack.solid}}を入れるとレールの下が埋まり、サポートなしで印刷できます。350°まで使えます。らせんにはサポートが必要です。

設定を変えても、上側の端の位置は変わりません。大きさは設定で変えてください。ハンドルで引っ張るとレールが伸びてしまい、端がほかのレールと合わなくなります。

エディターでコースを組み立てるには、次のパーツの上側の端を、前のパーツの下側の端に同じ高さで合わせます。正確なボディなので、エッジを丸めることができ、STEP書き出しでもそのまま書き出されます。

![ビー玉レール：丸い溝の直線、底が平らな直線、カーブ、らせん。](shot:marble-track)

## タイヤとホイール

{{ui:library.section.mechanics}} にある {{ui:shape.tyre}} と {{ui:shape.rim}} は、たがいにぴったり合う 2 つのシェイプです。模型の乗用車、トラック、トラクターのほか、自分で考えた小さな車輪にも使えます。どちらも寝かせた状態で置かれ、車軸が上を向き、車輪の外側が上になります。

![リムをはめたタイヤと、その横のタイヤの設定。](shot:tyre-rim)

- **プリセットから始める:** {{ui:wheel.preset}} には、できあがった車輪が 7 種類あります。{{ui:wheel.preset.car}}、{{ui:wheel.preset.offRoad}}、{{ui:wheel.preset.tractor}}、{{ui:wheel.preset.truck}}、{{ui:wheel.preset.balloon}}、{{ui:wheel.preset.buggy}}、{{ui:wheel.preset.slick}} です。プリセットを選ぶとすべての設定がまとめて入り、同じプリセットのタイヤとホイールはぴったり合います。
- **実物のタイヤからサイズを決める:** 実物のタイヤに書かれているサイズを {{ui:wheel.designation}} に入力します。たとえば 205/55 R16、31x10.5 R15、335/80 R20、7.50-16、1300x530-533 です。次に模型の {{ui:wheel.scale}} を 1:5 から 1:160 の中から選ぶか、自分の縮尺を入力します。この 2 つからミリメートルの寸法が計算されます。欄を空にして、{{ui:wheel.diameter}}、{{ui:wheel.width}}、{{ui:wheel.rim}}、{{ui:wheel.rimWidth}}、{{ui:wheel.flange}} を自分で入力することもできます。トレッドやハブなどの細かい部分も、サイズに合わせて大きくなったり小さくなったりします。
- **タイヤとホイールをセットで:** タイヤの {{ui:wheel.addRim}}、またはホイールの {{ui:wheel.addTyre}} を押すと、同じ寸法の相手のパーツがその場に置かれます。{{ui:wheel.play}} は 2 つの間のすき間です（はじめは 0.15 mm）。別々に印刷するか、グループ化して 1 つのパーツにします。1 つのパーツにするときは、すき間を 0 より少し小さくして、2 つが重なるようにします。
- **断面:** {{ui:tyre.treadWidth}}、{{ui:tyre.crown}}、{{ui:tyre.shoulder}}、{{ui:tyre.sidewall}} で、平らな乗用車のタイヤから丸いバルーンタイヤまで形を変えられます。{{ui:tyre.hollow}} と {{ui:tyre.wall}} を使うと、やわらかいフィラメント向けの中空のタイヤになります。
- **トレッド:** {{ui:tyre.tread}} では、ロード、リブ、スリック、オールテレーンブロック、マッド・軍用ブロック、V 字ブロック、トラクターラグ、ノブから選べます。{{ui:tyre.treadCount}}、{{ui:tyre.treadDepth}}、{{ui:tyre.groove}}、{{ui:tyre.treadRows}}、{{ui:tyre.treadAngle}}、{{ui:tyre.treadWrap}} を設定します。{{ui:tyre.treadFlip}} は、車の反対側の車輪用にパターンの向きを逆にします。
- **サイドウォール:** {{ui:tyre.text}} で、外側のサイドウォールに好きな文字を浮き出させます。{{ui:tyre.rings}} と {{ui:tyre.ribs}} は、リングと、短いリブを並べた輪を加えます。{{ui:tyre.innerSide}} をオンにすると、この 3 つが内側のサイドウォールにも付きます。
- **ホイール:** {{ui:rim.style}} はスポークかディスクです。{{ui:rim.spokes}}、{{ui:rim.spokeWidth}}、{{ui:rim.spokeTaper}}、{{ui:rim.spokeTwist}}、{{ui:rim.spokeSplit}} を設定します。スチールホイールにするなら {{ui:rim.holes}} を設定します。{{ui:rim.dish}} を大きくすると深リムになり、{{ui:rim.ring}} はビードロックリングやトラック用ホイールのロックリングになります。
- **ハブと車軸:** {{ui:rim.hub}}、{{ui:rim.bore}}、{{ui:rim.bolts}}、{{ui:rim.boltCircle}}、{{ui:rim.cap}} を設定します。ボルトはボルト頭か穴のどちらかにできます。{{ui:rim.axle}} は丸、D カット、四角、六角形の車軸に合わせられ、{{ui:rim.axlePlay}} も付けられます。12 mm の六角形は、1:10 の RC カーのホイールハブに合います。

**印刷:** タイヤは寝かせて印刷します。{{ui:tyre.treadChamfer}} は、トレッドのすべてのブロックの下面を 45° の斜面にするので、トレッドにサポートがいりません。内側のサイドウォールには何も付かないので、タイヤはプレートに平らに置けます。光造形（レジン）プリンターでは、この斜面をオフにしてください。サイドウォールが丸いタイヤは細い輪の上にのるため、下側のサイドウォールの下にサポートが必要です。リムのふちも 45° の斜面です。フェイスが平らなホイールは、表側を下にしてサポートなしで印刷できます。タイヤやホイールにサポートが必要なときは、設定の下にその案内が表示されます。

どちらも、STEP エクスポート用の正確な CAD ボディです。ただし、トレッドのブロックが 600 個より多いタイヤや、文字が 16 文字より多いタイヤは、細かいメッシュとして作られます。正確なタイヤの STEP ファイルは約 10〜40 MB と大きくなります。ブロックの 1 つ 1 つが自分の面を持つためです。

## パネル目盛り

{{ui:library.section.enclosure}} の {{ui:shape.panelScale}} は、電子工作ケースのフロントパネル用に回転つまみやスライダーの目盛りと正立数字を作成します。ベース板はなく目盛り・接続円弧・数字のみで構成され（既定の高さ 0.6 mm）、ソリッドのままなら凸印刷や多色印刷に、{{ui:inspector.hole}} に切り替えれば凹刻印になります。

- **{{ui:panelScale.type.dial}}:** つまみの周囲の円弧上に目盛りを配置します。{{ui:panelScale.diameter}}（既定 24 mm）と {{ui:panelScale.angle}}（30°〜360°、下に空きあり、360° では重複する終端目盛りを省略）を設定し、必要に応じて {{ui:panelScale.arc}} で全目盛りの内端をつなぎます。
- **{{ui:panelScale.rotation}}:** （{{ui:panelScale.type.dial}} のみ）ラベルを正立させたまま円弧を時計回りに回します。{{ui:panelScale.angle}} が 270° のとき、45° にすると9時の位置から始まり6時の位置で終わります。
- **{{ui:panelScale.type.linear}}:** {{ui:panelScale.length}}（既定 60 mm）の縦の直線に沿って横目盛りを並べ、{{ui:panelScale.numbers}} を左・右・なしから選べます。
- **値と目盛り:** {{ui:panelScale.from}} と {{ui:panelScale.to}}（0〜11 や -20〜3 などの範囲にも対応）、{{ui:panelScale.steps}}、{{ui:panelScale.minor}}、{{ui:panelScale.tickLength}}、{{ui:panelScale.tickWidth}}、{{ui:panelScale.textSize}} を設定します。数字の間隔は文字高さから計算され、混み合った目盛りや数字は重ならないよう自動で間引かれます。
- **{{ui:panelScale.labels}}:** 数字の代わりに、カンマで区切った語を入力します。たとえば入力切替なら AUX, CD, Radio, WWW です。各語に主目盛りが付くため、値とステップは不要になります。カンマの間を空けると、語のない目盛りになります。欄を空にすると数字に戻ります。どちらのスタイルでも使えます。
- **パネルの切り抜き:** {{ui:panelScale.addShaftHole}}（既定 7 mm の円柱）または {{ui:panelScale.addSliderSlot}}（目盛り長さに合わせたカプセル長穴、既定幅 2 mm）で、目盛りに位置合わせされた通常の穴を追加してフロントパネルとグループ化できます。

平面の目盛り面、真の円弧面、フォントの正確な曲線を持つ厳密な CAD ソリッドのため、STEP 出力やエッジ加工にも対応します。
