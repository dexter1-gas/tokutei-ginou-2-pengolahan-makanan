(function(){
'use strict';
const normalize=s=>String(s??'').normalize('NFKC').toLowerCase().replace(/[\s・･]/gu,'').replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96));
const hasJP=s=>/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(s);
const kanaRoman={'あ':'a','い':'i','う':'u','え':'e','お':'o','か':'ka','き':'ki','く':'ku','け':'ke','こ':'ko','さ':'sa','し':'shi','す':'su','せ':'se','そ':'so','た':'ta','ち':'chi','つ':'tsu','て':'te','と':'to','な':'na','に':'ni','ぬ':'nu','ね':'ne','の':'no','は':'ha','ひ':'hi','ふ':'fu','へ':'he','ほ':'ho','ま':'ma','み':'mi','む':'mu','め':'me','も':'mo','や':'ya','ゆ':'yu','よ':'yo','ら':'ra','り':'ri','る':'ru','れ':'re','ろ':'ro','わ':'wa','を':'o','ん':'n','が':'ga','ぎ':'gi','ぐ':'gu','げ':'ge','ご':'go','ざ':'za','じ':'ji','ず':'zu','ぜ':'ze','ぞ':'zo','だ':'da','ぢ':'ji','づ':'zu','で':'de','ど':'do','ば':'ba','び':'bi','ぶ':'bu','べ':'be','ぼ':'bo','ぱ':'pa','ぴ':'pi','ぷ':'pu','ぺ':'pe','ぽ':'po','ゔ':'vu','きゃ':'kya','きゅ':'kyu','きょ':'kyo','しゃ':'sha','しゅ':'shu','しょ':'sho','ちゃ':'cha','ちゅ':'chu','ちょ':'cho','にゃ':'nya','にゅ':'nyu','にょ':'nyo','ひゃ':'hya','ひゅ':'hyu','ひょ':'hyo','みゃ':'mya','みゅ':'myu','みょ':'myo','りゃ':'rya','りゅ':'ryu','りょ':'ryo','ぎゃ':'gya','ぎゅ':'gyu','ぎょ':'gyo','じゃ':'ja','じゅ':'ju','じょ':'jo','びゃ':'bya','びゅ':'byu','びょ':'byo','ぴゃ':'pya','ぴゅ':'pyu','ぴょ':'pyo','ふぁ':'fa','ふぃ':'fi','ふぇ':'fe','ふぉ':'fo','てぃ':'ti','でぃ':'di','うぃ':'wi','うぇ':'we','うぉ':'wo','ちぇ':'che','しぇ':'she','じぇ':'je'};
function romaji(s){const str=normalize(s);let out='',double=false;for(let i=0;i<str.length;i++){const c=str[i];if(c==='っ'){double=true;continue;}if(c==='ー'){const last=out.match(/[aeiou](?!.*[aeiou])/);out+=last?last[0]:'-';continue;}const pair=str.slice(i,i+2),r=kanaRoman[pair]||kanaRoman[c]||c;if(kanaRoman[pair])i++;if(double){out+=r.startsWith('ch')?'t':/^[bcdfghjklmnpqrstvwxyz]/.test(r)?r[0]:'';double=false;}out+=r;if(c==='ん'&&/^[あいうえおやゆよ]/.test(str[i+1]||''))out+="'";}return out;}
function createIndex(entries,material){
 const map=new Map();
 for(const v of entries||[]){if(!v?.jp||!v.id)continue;const k=normalize(v.jp),reading=String(v.y||'').trim();if(!k)continue;const prior=map.get(k);if(!prior){map.set(k,{jp:v.jp,y:reading,id:v.id,chapter:Number(v.ch)||0,pages:new Set()});}else{if(!prior.y&&reading)prior.y=reading;if(!prior.chapter&&v.ch)prior.chapter=Number(v.ch)||0;}}
 for(const {p,terms} of material||[])for(const term of terms||[]){const v=map.get(normalize(term));if(v&&Number.isInteger(p)&&p>=10&&p<=165)v.pages.add(p);}
 return {map,all:[...map.values()]};
}
function searchIndex(index,input){
 const text=String(input||'').trim().slice(0,1200);
 const japanese=text.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー々\dＡ-ＺA-Z]+(?:[・／%％σ]+[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー々\dＡ-ＺA-Z]+)*/gu)||[];
 const japaneseText=japanese.filter(hasJP).join('');
 const query=(hasJP(text)?japaneseText||text:text.replace(/^(arti(?:nya)?|tegese|makna|terjemahkan|apa arti(?:nya)?|apa itu|bahasa jepang(?:nya)?)\s*/i,'').replace(/\s*(artine\s*opo|artinya\s*apa|opo|apa)\??$/i,'')).trim();
 const k=normalize(query).replace(/[？?。!！]$/u,'');if(!k)return {kind:'none',items:[],unknown:[]};
 const direct=index.map.get(k);
 if(direct)return {kind:'exact',items:[direct],unknown:[]};
 const aliases=index.all.filter(v=>normalize(v.y)===k||normalize(romaji(v.y))===k||normalize(v.id)===k);
 if(aliases.length)return {kind:'exact',items:aliases.slice(0,6),unknown:[]};
 if(hasJP(query)){
  const segments=[],unknown=[];let j=0;while(j<k.length){let hit=null;for(let n=Math.min(24,k.length-j);n>=1;n--){const v=index.map.get(k.slice(j,j+n));if(v){hit={v,n};break;}}if(hit){if(!segments.includes(hit.v))segments.push(hit.v);j+=hit.n;}else{const c=k[j++];if(!/[のはがをにでともへやかねよ・。、「」！？\d]/u.test(c))unknown.push(c);}}
  if(segments.length)return {kind:'parts',items:segments.slice(0,10),unknown:[...new Set(unknown)].slice(0,20)};
 }
 const found=index.all.filter(v=>normalize(v.jp).includes(k)||normalize(v.y).includes(k)||normalize(v.id).includes(k)).sort((a,b)=>a.jp.length-b.jp.length);
 return {kind:found.length?'related':'none',items:found.slice(0,8),unknown:[]};
}

// Supplemental offline vocabulary; no estimated chapter or page references.
const OREN_EXTRA_VOCAB_RAW = `食品衛生管理|しょくひんえいせいかんり|pengelolaan higiene pangan
食品安全管理|しょくひんあんぜんかんり|manajemen keamanan pangan
衛生管理計画|えいせいかんりけいかく|rencana pengelolaan higiene
衛生管理基準|えいせいかんりきじゅん|standar pengelolaan higiene
一般衛生管理|いっぱんえいせいかんり|pengelolaan higiene umum
個人衛生|こじんえいせい|higiene pribadi
従業員衛生|じゅうぎょういんえいせい|higiene karyawan
手指衛生|しゅしえいせい|kebersihan tangan dan jari
手洗い設備|てあらいせつび|fasilitas cuci tangan
洗浄剤|せんじょうざい|bahan pembersih
消毒剤|しょうどくざい|bahan disinfeksi
殺菌剤|さっきんざい|bahan pembunuh mikroorganisme
洗浄液|せんじょうえき|larutan pembersih
洗浄不足|せんじょうぶそく|pembersihan tidak memadai
すすぎ|すすぎ|pembilasan
予備洗浄|よびせんじょう|pencucian awal
分解洗浄|ぶんかいせんじょう|pencucian dengan membongkar peralatan
定置洗浄|ていちせんじょう|pencucian peralatan tanpa membongkar (CIP)
洗浄手順|せんじょうてじゅん|prosedur pembersihan
洗浄記録|せんじょうきろく|catatan pembersihan
消毒濃度|しょうどくのうど|konsentrasi larutan disinfeksi
遊離残留塩素|ゆうりざんりゅうえんそ|klorin bebas yang tersisa
次亜塩素酸ナトリウム|じあえんそさんナトリウム|natrium hipoklorit
アルコール消毒|アルコールしょうどく|disinfeksi dengan alkohol
熱湯消毒|ねっとうしょうどく|disinfeksi dengan air panas
加熱殺菌|かねつさっきん|pembunuhan mikroorganisme dengan pemanasan
低温殺菌|ていおんさっきん|pasteurisasi suhu rendah
無菌充填|むきんじゅうてん|pengisian aseptik
再汚染|さいおせん|kontaminasi ulang
二次汚染|にじおせん|kontaminasi sekunder
交差汚染|こうさおせん|kontaminasi silang
交差接触|こうさせっしょく|kontak silang (misalnya alergen)
相互汚染|そうごおせん|kontaminasi antara bahan atau permukaan
汚染源|おせんげん|sumber kontaminasi
汚染防止|おせんぼうし|pencegahan kontaminasi
汚染区域|おせんくいき|zona terkontaminasi
清潔区域|せいけつくいき|zona bersih
準清潔区域|じゅんせいけつくいき|zona semi-bersih
区域区分|くいきくぶん|pembagian zona
動線管理|どうせんかんり|pengaturan jalur pergerakan
一方通行|いっぽうつうこう|arus satu arah
入室手順|にゅうしつてじゅん|prosedur masuk ruangan
粘着ローラー|ねんちゃくローラー|rol perekat penghilang debu/rambut
毛髪混入|もうはつこんにゅう|masuknya rambut ke produk
異物混入防止|いぶつこんにゅうぼうし|pencegahan masuknya benda asing
硬質異物|こうしついぶつ|benda asing keras
軟質異物|なんしついぶつ|benda asing lunak
金属片|きんぞくへん|serpihan logam
ガラス片|ガラスへん|pecahan kaca
樹脂片|じゅしへん|serpihan plastik/resin
刃こぼれ|はこぼれ|mata pisau sumbing
破片|はへん|pecahan
防虫対策|ぼうちゅうたいさく|tindakan pengendalian serangga
防鼠対策|ぼうそたいさく|tindakan pengendalian tikus
捕虫器|ほちゅうき|perangkap serangga
侵入経路|しんにゅうけいろ|jalur masuk
発生源|はっせいげん|sumber kemunculan
排水溝|はいすいこう|saluran pembuangan air
結露防止|けつろぼうし|pencegahan kondensasi
飛沫|ひまつ|percikan cairan
飛散防止|ひさんぼうし|pencegahan penyebaran percikan atau partikel
水はけ|みずはけ|kelancaran pembuangan air
清掃用具|せいそうようぐ|peralatan kebersihan
専用容器|せんようようき|wadah khusus
色分け管理|いろわけかんり|pengelolaan dengan kode warna
保管場所|ほかんばしょ|tempat penyimpanan
作業衣|さぎょうい|pakaian kerja
毛髪ネット|もうはつネット|jaring rambut
粘着マット|ねんちゃくマット|keset perekat
体調不良|たいちょうふりょう|kondisi badan tidak sehat
健康状態|けんこうじょうたい|kondisi kesehatan
申告義務|しんこくぎむ|kewajiban melapor
検便結果|けんべんけっか|hasil pemeriksaan feses
感染経路|かんせんけいろ|jalur penularan
潜伏期間|せんぷくきかん|masa inkubasi
無症状|むしょうじょう|tanpa gejala
病原性微生物|びょうげんせいびせいぶつ|mikroorganisme patogen
病原細菌|びょうげんさいきん|bakteri patogen
細菌増殖|さいきんぞうしょく|perkembangbiakan bakteri
増殖条件|ぞうしょくじょうけん|syarat pertumbuhan mikroorganisme
菌数測定|きんすうそくてい|pengukuran jumlah mikroba
一般生菌数|いっぱんせいきんすう|jumlah mikroba hidup umum
大腸菌群|だいちょうきんぐん|kelompok bakteri koliform
腸管出血性大腸菌|ちょうかんしゅっけつせいだいちょうきん|E. coli enterohemoragik
黄色ブドウ球菌|おうしょくブドウきゅうきん|Staphylococcus aureus
腸炎ビブリオ|ちょうえんビブリオ|Vibrio parahaemolyticus
リステリア菌|リステリアきん|bakteri Listeria
セレウス菌|セレウスきん|Bacillus cereus
ボツリヌス菌|ボツリヌスきん|Clostridium botulinum
ウェルシュ菌|ウェルシュきん|Clostridium perfringens
カンピロバクター|カンピロバクター|Campylobacter
酵母菌|こうぼきん|ragi atau khamir
糸状菌|しじょうきん|kapang
芽胞形成|がほうけいせい|pembentukan spora bakteri
耐熱性|たいねつせい|ketahanan terhadap panas
耐酸性|たいさんせい|ketahanan terhadap asam
毒素産生|どくそさんせい|produksi toksin
自然毒|しぜんどく|racun alami
化学物質残留|かがくぶっしつざんりゅう|residu bahan kimia
残留農薬|ざんりゅうのうやく|residu pestisida
食物アレルギー|しょくもつアレルギー|alergi makanan
特定原材料|とくていげんざいりょう|bahan tertentu yang wajib ditandai terkait alergen di Jepang
アレルゲン管理|アレルゲンかんり|pengelolaan atau pengendalian alergen
表示漏れ|ひょうじもれ|informasi label yang terlewat
表示間違い|ひょうじまちがい|kesalahan label
誤表示|ごひょうじ|pelabelan salah
原材料表示|げんざいりょうひょうじ|informasi bahan baku pada label
栄養成分表示|えいようせいぶんひょうじ|label informasi gizi
保存方法|ほぞんほうほう|cara penyimpanan
期限表示|きげんひょうじ|label batas waktu
賞味期限設定|しょうみきげんせってい|penetapan batas mutu terbaik
消費期限設定|しょうひきげんせってい|penetapan batas waktu aman dikonsumsi
期限切れ|きげんぎれ|melewati batas waktu
冷蔵保管|れいぞうほかん|penyimpanan dalam pendingin
冷凍保管|れいとうほかん|penyimpanan beku
常温保管|じょうおんほかん|penyimpanan suhu ruang
温度逸脱|おんどいつだつ|penyimpangan dari rentang suhu
温度履歴|おんどりれき|riwayat suhu
中心温度|ちゅうしんおんど|suhu bagian tengah produk
品温|ひんおん|suhu produk
庫内温度|こないおんど|suhu di dalam ruang penyimpanan
冷却速度|れいきゃくそくど|laju pendinginan
急速冷却|きゅうそくれいきゃく|pendinginan cepat
急速凍結|きゅうそくとうけつ|pembekuan cepat
解凍時|かいとうじ|saat pencairan produk beku
再凍結|さいとうけつ|pembekuan ulang
水分活性値|すいぶんかっせいち|nilai aktivitas air
酸性度|さんせいど|tingkat keasaman
塩分濃度|えんぶんのうど|konsentrasi garam
糖度|とうど|kadar gula
水分含有量|すいぶんがんゆうりょう|kadar air
酸化防止|さんかぼうし|pencegahan oksidasi
腐敗防止|ふはいぼうし|pencegahan pembusukan
品質劣化|ひんしつれっか|penurunan mutu
食品防御|しょくひんぼうぎょ|perlindungan pangan dari kontaminasi disengaja
食品偽装|しょくひんぎそう|pemalsuan pangan
危害分析|きがいぶんせき|analisis bahaya
危害要因分析|きがいよういんぶんせき|analisis faktor bahaya
生物的危害要因|せいぶつてききがいよういん|faktor bahaya biologis
化学的危害要因|かがくてききがいよういん|faktor bahaya kimia
物理的危害要因|ぶつりてききがいよういん|faktor bahaya fisik
重要管理点|じゅうようかんりてん|titik kendali kritis (CCP)
管理基準値|かんりきじゅんち|nilai batas atau standar pengendalian
許容限界|きょようげんかい|batas yang dapat diterima
監視方法|かんしほうほう|metode pemantauan
監視頻度|かんしひんど|frekuensi pemantauan
逸脱処置|いつだつしょち|penanganan penyimpangan
是正処置|ぜせいしょち|tindakan korektif
改善措置|かいぜんそち|tindakan perbaikan
検証手順|けんしょうてじゅん|prosedur verifikasi
妥当性確認|だとうせいかくにん|validasi
記録保存|きろくほぞん|penyimpanan catatan
記録の改ざん|きろくのかいざん|pemalsuan atau manipulasi catatan
工程図|こうていず|diagram alur proses
製造工程図|せいぞうこうていず|diagram alur produksi
現場確認|げんばかくにん|konfirmasi langsung di lapangan
管理対象|かんりたいしょう|objek pengendalian
管理方法|かんりほうほう|metode pengelolaan
管理項目|かんりこうもく|aspek yang dikendalikan
管理値|かんりち|nilai pengendalian
基準超過|きじゅんちょうか|melampaui standar
規格外|きかくがい|di luar spesifikasi
逸脱品|いつだつひん|produk yang menyimpang
隔離保管|かくりほかん|penyimpanan terpisah
出荷停止|しゅっかていし|penghentian pengiriman
販売停止|はんばいていし|penghentian penjualan
製品回収|せいひんかいしゅう|penarikan produk
自主回収|じしゅかいしゅう|penarikan produk secara sukarela
回収対象|かいしゅうたいしょう|produk yang menjadi sasaran penarikan
回収率|かいしゅうりつ|persentase produk yang berhasil ditarik
追跡調査|ついせきちょうさ|penyelidikan pelacakan
遡及調査|そきゅうちょうさ|penelusuran ke asal atau tahap sebelumnya
原材料受入|げんざいりょううけいれ|penerimaan bahan baku
受入検査|うけいれけんさ|inspeksi penerimaan
納入業者|のうにゅうぎょうしゃ|pemasok
仕入先|しいれさき|pihak pemasok
仕入数量|しいれすうりょう|jumlah pembelian
納品書|のうひんしょ|surat pengiriman barang
検収|けんしゅう|pemeriksaan dan penerimaan barang
製造年月日|せいぞうねんがっぴ|tanggal produksi
製造番号|せいぞうばんごう|nomor produksi
製造ロット|せいぞうロット|lot atau batch produksi
原料ロット|げんりょうロット|lot bahan baku
ロット管理|ロットかんり|pengelolaan lot
出荷先|しゅっかさき|tujuan pengiriman
出荷記録|しゅっかきろく|catatan pengiriman
入出庫記録|にゅうしゅっこきろく|catatan barang masuk dan keluar gudang
在庫管理|ざいこかんり|pengelolaan persediaan
帳簿在庫|ちょうぼざいこ|stok menurut catatan
実在庫|じつざいこ|stok aktual
在庫差異|ざいこさい|selisih stok
棚卸し|たなおろし|penghitungan stok fisik
安全在庫|あんぜんざいこ|persediaan pengaman
欠品|けっぴん|kehabisan stok
過剰在庫|かじょうざいこ|stok berlebih
滞留在庫|たいりゅうざいこ|stok yang lama tertahan
先入先出法|さきいれさきだしほう|metode masuk pertama keluar pertama (FIFO)
先期限先出し|さききげんさきだし|mendahulukan produk dengan batas waktu terdekat (FEFO)
発注点|はっちゅうてん|titik pemesanan ulang
発注量|はっちゅうりょう|jumlah pemesanan
納期管理|のうきかんり|pengelolaan tenggat pengiriman
欠品防止|けっぴんぼうし|pencegahan kehabisan stok
荷受け|にうけ|penerimaan muatan
検品|けんぴん|pemeriksaan barang
荷崩れ|にくずれ|tumpukan muatan roboh
積載量|せきさいりょう|jumlah muatan
積み込み|つみこみ|pemuatan barang
荷下ろし|におろし|pembongkaran muatan
誤出荷|ごしゅっか|kesalahan pengiriman
出荷判定|しゅっかはんてい|penentuan kelayakan pengiriman
出荷検査|しゅっかけんさ|inspeksi sebelum pengiriman
輸送中|ゆそうちゅう|selama pengangkutan
温度管理記録|おんどかんりきろく|catatan pengendalian suhu
製造指示書|せいぞうしじしょ|lembar instruksi produksi
作業標準書|さぎょうひょうじゅんしょ|dokumen standar kerja
標準作業手順書|ひょうじゅんさぎょうてじゅんしょ|prosedur operasi standar (SOP)
作業工程|さぎょうこうてい|tahapan pekerjaan
工程管理|こうていかんり|pengelolaan proses
生産計画|せいさんけいかく|rencana produksi
計画数量|けいかくすうりょう|jumlah yang direncanakan
実績数量|じっせきすうりょう|jumlah realisasi
計画達成率|けいかくたっせいりつ|persentase pencapaian rencana
生産能力|せいさんのうりょく|kapasitas produksi
最大生産量|さいだいせいさんりょう|jumlah produksi maksimum
目標生産量|もくひょうせいさんりょう|target jumlah produksi
生産性向上|せいさんせいこうじょう|peningkatan produktivitas
作業効率|さぎょうこうりつ|efisiensi kerja
稼働時間|かどうじかん|waktu operasi
実稼働時間|じつかどうじかん|waktu operasi aktual
停止時間|ていしじかん|waktu berhenti
稼働率|かどうりつ|tingkat operasi
設備稼働率|せつびかどうりつ|tingkat pemanfaatan peralatan
時間当たり|じかんあたり|per satuan waktu
一人当たり|ひとりあたり|per orang
単位時間|たんいじかん|satuan waktu
作業工数|さぎょうこうすう|jumlah jam-orang atau beban kerja
総工数|そうこうすう|total jam-orang
所要時間|しょようじかん|waktu yang dibutuhkan
実働時間|じつどうじかん|waktu kerja efektif
休憩時間|きゅうけいじかん|waktu istirahat
段取り時間|だんどりじかん|waktu persiapan atau setelan
切替時間|きりかえじかん|waktu pergantian produk/setelan
段取り替え|だんどりがえ|pergantian setelan produksi
品種切替|ひんしゅきりかえ|pergantian jenis produk
仕掛品|しかかりひん|barang dalam proses
半製品|はんせいひん|produk setengah jadi
完成品|かんせいひん|produk akhir
歩留まり率|ぶどまりりつ|persentase hasil dibandingkan input
製品歩留まり|せいひんぶどまり|tingkat hasil produk
良品率|りょうひんりつ|persentase produk baik
不良品率|ふりょうひんりつ|persentase produk cacat
廃棄率|はいきりつ|persentase produk terbuang
ロス率|ロスりつ|persentase kehilangan
原料使用量|げんりょうしようりょう|jumlah bahan baku yang digunakan
投入量|とうにゅうりょう|jumlah input bahan
取れ高|とれだか|jumlah hasil yang diperoleh
仕上がり量|しあがりりょう|jumlah hasil akhir
欠減量|けつげんりょう|jumlah penyusutan
重量減少|じゅうりょうげんしょう|penurunan berat
重量増加|じゅうりょうぞうか|kenaikan berat
内容量|ないようりょう|berat atau volume isi bersih
正味重量|しょうみじゅうりょう|berat bersih
風袋重量|ふうたいじゅうりょう|berat kemasan atau wadah
総重量|そうじゅうりょう|berat total
計量誤差|けいりょうごさ|galat penimbangan
許容誤差|きょようごさ|galat yang diizinkan
過不足|かふそく|kelebihan atau kekurangan
過量|かりょう|jumlah berlebih
不足量|ふそくりょう|jumlah yang kurang
差引|さしひき|selisih setelah pengurangan
換算係数|かんさんけいすう|faktor konversi
単位換算|たんいかんさん|konversi satuan
希釈倍率|きしゃくばいりつ|faktor pengenceran
原液濃度|げんえきのうど|konsentrasi larutan awal
配合比率|はいごうひりつ|rasio campuran bahan
構成比|こうせいひ|proporsi komponen terhadap total
増加率|ぞうかりつ|persentase kenaikan
減少率|げんしょうりつ|persentase penurunan
前月比|ぜんげつひ|perbandingan terhadap bulan sebelumnya
前年同月比|ぜんねんどうげつひ|perbandingan bulan yang sama tahun sebelumnya
累計値|るいけいち|nilai kumulatif
累積比率|るいせきひりつ|persentase kumulatif
中央値|ちゅうおうち|median
最頻値|さいひんち|modus
加重平均|かじゅうへいきん|rata-rata tertimbang
母集団|ぼしゅうだん|populasi statistik
標本数|ひょうほんすう|jumlah sampel
測定値|そくていち|nilai hasil pengukuran
規格上限|きかくじょうげん|batas atas spesifikasi
規格下限|きかくかげん|batas bawah spesifikasi
管理上限|かんりじょうげん|batas atas pengendalian
管理下限|かんりかげん|batas bawah pengendalian
横軸|よこじく|sumbu horizontal
縦軸|たてじく|sumbu vertikal
目盛り|めもり|skala
凡例|はんれい|legenda grafik
階級幅|かいきゅうはば|lebar kelas data
度数|どすう|frekuensi data
累積度数|るいせきどすう|frekuensi kumulatif
分布|ぶんぷ|distribusi
散布図|さんぷず|diagram pencar
折れ線グラフ|おれせんグラフ|grafik garis
棒グラフ|ぼうグラフ|grafik batang
円グラフ|えんグラフ|diagram lingkaran
管理図|かんりず|peta kendali
傾向|けいこう|kecenderungan atau tren
ばらつき|ばらつき|variasi atau ketidakseragaman
外れ値|はずれち|nilai pencilan
相関関係|そうかんかんけい|hubungan korelasi
正の相関|せいのそうかん|korelasi positif
負の相関|ふのそうかん|korelasi negatif
原因別|げんいんべつ|menurut penyebab
項目別|こうもくべつ|menurut kategori
特性要因図|とくせいよういんず|diagram sebab-akibat (fishbone)
層別|そうべつ|stratifikasi atau pengelompokan data
チェックシート|チェックシート|lembar pemeriksaan atau pengumpulan data
散らばり|ちらばり|penyebaran data
工程能力|こうていのうりょく|kemampuan proses
品質保証|ひんしつほしょう|jaminan mutu
品質方針|ひんしつほうしん|kebijakan mutu
品質目標|ひんしつもくひょう|sasaran mutu
品質異常|ひんしついじょう|ketidaknormalan mutu
不適合品|ふてきごうひん|produk tidak sesuai
不適合事項|ふてきごうじこう|hal yang tidak sesuai persyaratan
原因究明|げんいんきゅうめい|penyelidikan penyebab
根本原因|こんぽんげんいん|akar penyebab
再発防止策|さいはつぼうしさく|tindakan pencegahan kejadian berulang
未然防止|みぜんぼうし|pencegahan sebelum terjadi
水平展開|すいへいてんかい|penerapan perbaikan ke bagian lain
改善提案|かいぜんていあん|usulan perbaikan
効果確認|こうかかくにん|pemeriksaan hasil perbaikan
対策実施|たいさくじっし|pelaksanaan tindakan perbaikan
継続的改善|けいぞくてきかいぜん|perbaikan berkelanjutan
標準化|ひょうじゅんか|standardisasi
手順遵守|てじゅんじゅんしゅ|kepatuhan terhadap prosedur
規格適合|きかくてきごう|kesesuaian dengan spesifikasi
抜取検査|ぬきとりけんさ|inspeksi berdasarkan sampel
全数検査|ぜんすうけんさ|inspeksi seluruh unit
目視検査|もくしけんさ|inspeksi visual
官能検査|かんのうけんさ|pengujian dengan indra
抜き取り|ぬきとり|pengambilan sampel
検査頻度|けんさひんど|frekuensi inspeksi
合否判定|ごうひはんてい|penilaian lulus atau tidak
判定基準|はんていきじゅん|kriteria penilaian
検査成績書|けんさせいせきしょ|laporan hasil inspeksi
校正記録|こうせいきろく|catatan kalibrasi
秤の校正|はかりのこうせい|kalibrasi timbangan
計測器|けいそくき|alat pengukur
測定機器|そくていきき|perangkat ukur
基準器|きじゅんき|alat referensi standar
精度確認|せいどかくにん|pemeriksaan ketelitian
誤検知|ごけんち|deteksi yang keliru
検出感度|けんしゅつかんど|sensitivitas deteksi
検出限界|けんしゅつげんかい|batas deteksi
テストピース|テストピース|benda uji untuk pemeriksaan detektor
異物検出装置|いぶつけんしゅつそうち|alat pendeteksi benda asing
金属検出機|きんぞくけんしゅつき|detektor logam
Ｘ線検査装置|エックスせんけんさそうち|alat inspeksi sinar-X
重量選別機|じゅうりょうせんべつき|mesin penyortir berdasarkan berat
計量器|けいりょうき|alat penimbang atau pengukur
包装不良|ほうそうふりょう|cacat kemasan
密封不良|みっぷうふりょう|penutupan tidak rapat
シール不良|シールふりょう|cacat penyegelan
印字不良|いんじふりょう|cacat pencetakan
噛み込み|かみこみ|bahan terjepit pada bagian penutupan atau mesin
真空包装|しんくうほうそう|pengemasan vakum
ガス置換包装|ガスちかんほうそう|pengemasan dengan penggantian gas
包装資材|ほうそうしざい|material kemasan
包材|ほうざい|bahan kemasan
受入基準|うけいれきじゅん|kriteria penerimaan
充填量|じゅうてんりょう|jumlah pengisian
供給量|きょうきゅうりょう|jumlah pasokan
混合比|こんごうひ|rasio pencampuran
撹拌|かくはん|pengadukan
混練|こんれん|pencampuran dan pengulenan
粉砕|ふんさい|penghancuran menjadi partikel
粗熱|あらねつ|panas awal yang masih tersisa setelah memasak
下処理|したしょり|persiapan awal bahan
下味|したあじ|bumbu atau rasa dasar
成形|せいけい|pembentukan
整形|せいけい|merapikan bentuk
脱水|だっすい|penghilangan air
水切り|みずきり|penirisan
湯切り|ゆきり|penirisan air panas
異常停止|いじょうていし|berhenti akibat kondisi abnormal
非常停止装置|ひじょうていしそうち|perangkat penghentian darurat
安全装置|あんぜんそうち|perangkat keselamatan
安全カバー|あんぜんカバー|penutup pelindung
安全柵|あんぜんさく|pagar pelindung
可動部|かどうぶ|bagian yang bergerak
回転部|かいてんぶ|bagian yang berputar
作動範囲|さどうはんい|jangkauan gerak alat
立入禁止|たちいりきんし|dilarang masuk
巻き込まれ|まきこまれ|terseret ke bagian mesin
挟まれ|はさまれ|terjepit
切創|せっそう|luka sayat
擦過傷|さっかしょう|luka lecet
転倒災害|てんとうさいがい|kecelakaan jatuh karena terpeleset atau tersandung
墜落災害|ついらくさいがい|kecelakaan jatuh dari ketinggian
感電災害|かんでんさいがい|kecelakaan akibat sengatan listrik
腰痛予防|ようつうよぼう|pencegahan nyeri pinggang
重量物取扱い|じゅうりょうぶつとりあつかい|penanganan benda berat
保護眼鏡|ほごめがね|kacamata pelindung
耐切創手袋|たいせっそうてぶくろ|sarung tangan tahan sayat
耐熱手袋|たいねつてぶくろ|sarung tangan tahan panas
防じんマスク|ぼうじんマスク|masker pelindung debu
耳栓|みみせん|penyumbat telinga
滑り止め|すべりどめ|pencegah selip
安全靴|あんぜんぐつ|sepatu keselamatan
危険源|きけんげん|sumber bahaya
危険性|きけんせい|tingkat atau sifat bahaya
有害性|ゆうがいせい|sifat merugikan kesehatan
重篤度|じゅうとくど|tingkat keparahan dampak
発生可能性|はっせいかのうせい|kemungkinan terjadinya
リスク低減措置|リスクていげんそち|tindakan pengurangan risiko
本質的安全化|ほんしつてきあんぜんか|pengurangan bahaya melalui rancangan yang lebih aman
工学的対策|こうがくてきたいさく|pengendalian melalui rekayasa teknis
管理的対策|かんりてきたいさく|pengendalian administratif
保護具着用|ほごぐちゃくよう|pemakaian alat pelindung diri
危険予知活動|きけんよちかつどう|kegiatan antisipasi bahaya (KY)
危険予知訓練|きけんよちくんれん|pelatihan antisipasi bahaya (KYT)
指差呼称|しさこしょう|menunjuk dan menyebut dengan suara
指差し確認|ゆびさしかくにん|konfirmasi dengan menunjuk
ヒヤリハット報告|ヒヤリハットほうこく|laporan kejadian nyaris celaka
労働災害防止|ろうどうさいがいぼうし|pencegahan kecelakaan kerja
安全衛生教育|あんぜんえいせいきょういく|pendidikan keselamatan dan kesehatan kerja
安全衛生委員会|あんぜんえいせいいいんかい|komite keselamatan dan kesehatan kerja
安全衛生管理体制|あんぜんえいせいかんりたいせい|sistem pengelolaan keselamatan dan kesehatan kerja
労働安全衛生マネジメントシステム|ろうどうあんぜんえいせいマネジメントシステム|sistem manajemen keselamatan dan kesehatan kerja (OSHMS)
安全衛生方針|あんぜんえいせいほうしん|kebijakan keselamatan dan kesehatan kerja
安全衛生目標|あんぜんえいせいもくひょう|sasaran keselamatan dan kesehatan kerja
作業環境測定|さぎょうかんきょうそくてい|pengukuran lingkungan kerja
健康診断|けんこうしんだん|pemeriksaan kesehatan
産業医|さんぎょうい|dokter kesehatan kerja
労働衛生|ろうどうえいせい|kesehatan kerja
熱中症対策|ねっちゅうしょうたいさく|pencegahan gangguan akibat panas
暑熱環境|しょねつかんきょう|lingkungan panas
騒音対策|そうおんたいさく|pengendalian kebisingan
換気設備|かんきせつび|peralatan ventilasi
局所排気装置|きょくしょはいきそうち|alat ventilasi pembuangan lokal
照度|しょうど|tingkat pencahayaan
避難訓練|ひなんくんれん|latihan evakuasi
緊急連絡網|きんきゅうれんらくもう|jaringan kontak darurat
緊急時対応|きんきゅうじたいおう|penanganan kondisi darurat
応急処置|おうきゅうしょち|pertolongan awal
救護|きゅうご|pertolongan atau penyelamatan
安全点検|あんぜんてんけん|pemeriksaan keselamatan
始業前点検|しぎょうまえてんけん|pemeriksaan sebelum mulai kerja
日常点検|にちじょうてんけん|pemeriksaan harian
定期点検|ていきてんけん|pemeriksaan berkala
設備保全|せつびほぜん|pemeliharaan peralatan
予防保全|よぼうほぜん|pemeliharaan preventif
事後保全|じごほぜん|pemeliharaan setelah kerusakan
保守点検|ほしゅてんけん|pemeliharaan dan inspeksi
故障原因|こしょうげんいん|penyebab kerusakan mesin
摩耗|まもう|keausan
劣化|れっか|penurunan kondisi
漏電|ろうでん|kebocoran arus listrik
漏れ|もれ|kebocoran atau kelalaian
緩み|ゆるみ|bagian yang kendur
締付け|しめつけ|pengencangan
絶縁|ぜつえん|isolasi listrik
潤滑油|じゅんかつゆ|minyak pelumas
異音|いおん|suara abnormal
異常振動|いじょうしんどう|getaran abnormal
運転再開|うんてんさいかい|melanjutkan operasi mesin
電源遮断|でんげんしゃだん|pemutusan sumber listrik
誤操作|ごそうさ|kesalahan pengoperasian
誤作動|ごさどう|kerja alat yang tidak semestinya
安全確認|あんぜんかくにん|konfirmasi keselamatan
作業責任者|さぎょうせきにんしゃ|penanggung jawab pekerjaan
現場責任者|げんばせきにんしゃ|penanggung jawab lapangan
班長|はんちょう|ketua kelompok kerja
監督者|かんとくしゃ|pengawas
教育担当者|きょういくたんとうしゃ|penanggung jawab pelatihan
指導内容|しどうないよう|isi bimbingan
教育訓練|きょういくくんれん|pendidikan dan pelatihan
技能習得|ぎのうしゅうとく|penguasaan keterampilan
熟練者|じゅくれんしゃ|pekerja berpengalaman
新人教育|しんじんきょういく|pelatihan pekerja baru
理解度|りかいど|tingkat pemahaman
習熟度|しゅうじゅくど|tingkat penguasaan keterampilan
力量|りきりょう|kompetensi atau kemampuan
適性|てきせい|kesesuaian atau bakat
配置転換|はいちてんかん|pemindahan penempatan kerja
人員配置|じんいんはいち|penempatan tenaga kerja
適材適所|てきざいてきしょ|menempatkan orang sesuai kemampuan
役割分担|やくわりぶんたん|pembagian peran
作業分担|さぎょうぶんたん|pembagian pekerjaan
負荷分散|ふかぶんさん|pembagian beban
引継ぎ事項|ひきつぎじこう|hal yang perlu diserahterimakan
申し送り|もうしおくり|penyampaian informasi kepada shift berikutnya
報告内容|ほうこくないよう|isi laporan
情報共有|じょうほうきょうゆう|berbagi informasi
意思疎通|いしそつう|komunikasi atau saling memahami
認識のずれ|にんしきのずれ|perbedaan pemahaman
相互確認|そうごかくにん|pemeriksaan timbal balik
復唱確認|ふくしょうかくにん|konfirmasi dengan mengulang ucapan
指示徹底|しじてってい|memastikan instruksi dipahami dan dilaksanakan
周知徹底|しゅうちてってい|memastikan informasi diketahui seluruh pihak
自主性|じしゅせい|inisiatif mandiri
責任感|せきにんかん|rasa tanggung jawab
協調性|きょうちょうせい|kemampuan bekerja sama
作業意欲|さぎょういよく|motivasi kerja
部下育成|ぶかいくせい|pengembangan bawahan
面談|めんだん|pertemuan atau wawancara
評価基準|ひょうかきじゅん|kriteria evaluasi
目標設定|もくひょうせってい|penetapan target
進捗管理|しんちょくかんり|pengendalian kemajuan
進捗状況|しんちょくじょうきょう|status kemajuan
実施状況|じっしじょうきょう|status pelaksanaan
達成状況|たっせいじょうきょう|status pencapaian
課題抽出|かだいちゅうしゅつ|identifikasi masalah atau tugas
現状把握|げんじょうはあく|memahami kondisi saat ini
現状分析|げんじょうぶんせき|analisis kondisi saat ini
優先順位|ゆうせんじゅんい|urutan prioritas
改善活動|かいぜんかつどう|kegiatan perbaikan
改善計画|かいぜんけいかく|rencana perbaikan
実行計画|じっこうけいかく|rencana pelaksanaan
実施期限|じっしきげん|tenggat pelaksanaan
定着|ていちゃく|menjadi kebiasaan atau benar-benar diterapkan
見直し|みなおし|peninjauan ulang
振り返り|ふりかえり|refleksi atau evaluasi kembali
効率化|こうりつか|peningkatan efisiensi
省力化|しょうりょくか|pengurangan kebutuhan tenaga kerja
合理化|ごうりか|rasionalisasi proses
工程短縮|こうていたんしゅく|pemendekan tahapan proses
作業改善|さぎょうかいぜん|perbaikan cara kerja
ムダ取り|ムダとり|penghilangan pemborosan
手待ち|てまち|waktu menunggu tanpa pekerjaan
仕損じ|しそんじ|kesalahan pengerjaan atau produk gagal
手直し|てなおし|pengerjaan ulang atau perbaikan
やり直し|やりなおし|mengulang pekerjaan
原価管理|げんかかんり|pengelolaan biaya pokok
製造原価|せいぞうげんか|biaya pokok produksi
材料費|ざいりょうひ|biaya bahan
労務費|ろうむひ|biaya tenaga kerja
製造経費|せいぞうけいひ|biaya produksi lainnya
固定費|こていひ|biaya tetap
変動費|へんどうひ|biaya variabel
直接費|ちょくせつひ|biaya langsung
間接費|かんせつひ|biaya tidak langsung
原価低減|げんかていげん|pengurangan biaya pokok
費用対効果|ひようたいこうか|perbandingan biaya dengan manfaat
採算性|さいさんせい|tingkat kelayakan keuntungan
売上高|うりあげだか|jumlah penjualan atau omzet
利益率|りえきりつ|persentase laba
損益分岐点|そんえきぶんきてん|titik impas (BEP)
生産ロス|せいさんロス|kehilangan dalam proses produksi
食品ロス削減|しょくひんロスさくげん|pengurangan pemborosan pangan
廃棄物分別|はいきぶつぶんべつ|pemilahan limbah
産業廃棄物|さんぎょうはいきぶつ|limbah industri
排水処理|はいすいしょり|pengolahan air limbah
省エネルギー|しょうエネルギー|penghematan energi
電力使用量|でんりょくしようりょう|konsumsi listrik
節水|せっすい|penghematan air
再資源化|さいしげんか|pengolahan kembali menjadi sumber daya
再利用|さいりよう|pemakaian ulang
適正処理|てきせいしょり|pengolahan yang sesuai
環境負荷|かんきょうふか|beban dampak terhadap lingkungan
以下のうち|いかのうち|di antara pilihan berikut
次のうち|つぎのうち|di antara yang berikut
最も適切|もっともてきせつ|paling tepat
最も不適切|もっともふてきせつ|paling tidak tepat
適切でない|てきせつでない|tidak tepat
誤っている|あやまっている|keliru atau salah
正しいもの|ただしいもの|pilihan yang benar
誤っているもの|あやまっているもの|pilihan yang keliru
該当する|がいとうする|termasuk dalam kriteria
該当しない|がいとうしない|tidak termasuk dalam kriteria
当てはまる|あてはまる|cocok atau berlaku
選びなさい|えらびなさい|pilihlah
求めなさい|もとめなさい|hitunglah atau tentukanlah
算出する|さんしゅつする|menghitung nilai
比較する|ひかくする|membandingkan
読み取る|よみとる|membaca dan memahami data
図に示す|ずにしめす|ditunjukkan dalam gambar
表に示す|ひょうにしめす|ditunjukkan dalam tabel
条件を満たす|じょうけんをみたす|memenuhi syarat
不足している|ふそくしている|masih kurang
超えている|こえている|melampaui
下回る|したまわる|berada di bawah
上回る|うわまわる|melebihi
満たない|みたない|kurang dari
達する|たっする|mencapai
少なくとも|すくなくとも|minimal atau setidaknya
最大限|さいだいげん|sebesar-besarnya
最小限|さいしょうげん|seminimal mungkin
およそ|およそ|kira-kira
約|やく|sekitar
以内|いない|tidak melebihi batas (termasuk batas)
未満|みまん|kurang dari (tidak termasuk batas)
以下|いか|tidak lebih dari (termasuk batas)
以上|いじょう|setidaknya (termasuk batas)
以降|いこう|mulai saat tersebut dan setelahnya
以前|いぜん|saat tersebut atau sebelumnya
直前|ちょくぜん|tepat sebelum
直後|ちょくご|tepat setelah
途中|とちゅう|di tengah proses
あらかじめ|あらかじめ|sebelumnya atau terlebih dahulu
速やかに|すみやかに|dengan segera
直ちに|ただちに|seketika atau segera
随時|ずいじ|sewaktu-waktu sesuai kebutuhan
定期的に|ていきてきに|secara berkala
一時的に|いちじてきに|untuk sementara
継続的に|けいぞくてきに|secara berkelanjutan
確実に|かくじつに|secara pasti atau andal
適宜|てきぎ|seperlunya atau sesuai situasi
原則として|げんそくとして|sebagai aturan umum
例外として|れいがいとして|sebagai pengecualian
必要に応じて|ひつようにおうじて|sesuai kebutuhan
状況に応じて|じょうきょうにおうじて|sesuai kondisi
場合によっては|ばあいによっては|bergantung pada keadaan
万が一|まんがいち|jika sampai terjadi
ただし|ただし|namun dengan ketentuan
したがって|したがって|oleh karena itu
一方で|いっぽうで|di sisi lain
それぞれ|それぞれ|masing-masing
いずれも|いずれも|semuanya
いずれか|いずれか|salah satunya
のみ|のみ|hanya
限らず|かぎらず|tidak terbatas pada
除く|のぞく|mengecualikan
含む|ふくむ|mencakup
組み合わせ|くみあわせ|kombinasi
順序|じゅんじょ|urutan
手順どおり|てじゅんどおり|sesuai prosedur
優先する|ゆうせんする|memprioritaskan
省略する|しょうりゃくする|melewati atau menghilangkan
遵守する|じゅんしゅする|mematuhi
徹底する|てっていする|memastikan diterapkan secara menyeluruh
講じる|こうじる|mengambil atau menerapkan tindakan
努める|つとめる|berupaya
怠る|おこたる|mengabaikan atau lalai
避ける|さける|menghindari
防ぐ|ふせぐ|mencegah
抑える|おさえる|menekan atau mengendalikan
促す|うながす|mendorong
図る|はかる|mengupayakan
高める|たかめる|meningkatkan
低減する|ていげんする|mengurangi
維持する|いじする|mempertahankan
改善する|かいぜんする|memperbaiki
把握する|はあくする|memahami atau mengetahui kondisi
見極める|みきわめる|menilai dengan cermat
見落とす|みおとす|luput melihat
見逃す|みのがす|melewatkan atau gagal mendeteksi
取り除く|とりのぞく|menyingkirkan
取り扱う|とりあつかう|menangani
取り替える|とりかえる|mengganti
整える|ととのえる|merapikan atau menyiapkan
備える|そなえる|mempersiapkan atau melengkapi
伴う|ともなう|disertai
及ぼす|およぼす|memberikan pengaruh
生じる|しょうじる|timbul
異なる|ことなる|berbeda
偏る|かたよる|tidak merata atau condong
重なる|かさなる|bertumpuk atau bertepatan
繰り返す|くりかえす|mengulang
振り分ける|ふりわける|membagi atau mengalokasikan
割り当てる|わりあてる|menetapkan alokasi
引き継ぐ|ひきつぐ|meneruskan tugas atau menerima serah terima
申し出る|もうしでる|mengajukan atau menyampaikan
取り組む|とりくむ|menangani dengan sungguh-sungguh
支障|ししょう|gangguan atau hambatan
不備|ふび|ketidaklengkapan
過失|かしつ|kelalaian
故意|こい|kesengajaan
誤認|ごにん|kesalahan mengenali
不明瞭|ふめいりょう|tidak jelas
妥当|だとう|wajar atau layak
適正|てきせい|tepat atau sesuai
有効|ゆうこう|efektif atau berlaku
無効|むこう|tidak berlaku atau tidak efektif
一律|いちりつ|seragam untuk semua
均一|きんいつ|seragam atau merata
不均一|ふきんいつ|tidak seragam
過度|かど|berlebihan
過小|かしょう|terlalu kecil
顕著|けんちょ|mencolok atau signifikan
緩やか|ゆるやか|bertahap atau landai
急激|きゅうげき|mendadak atau tajam
一定|いってい|tetap atau konstan
余裕|よゆう|kelonggaran atau cadangan
余分|よぶん|kelebihan
範囲内|はんいない|dalam rentang
範囲外|はんいがい|di luar rentang
目安|めやす|patokan perkiraan
根拠|こんきょ|dasar atau bukti
実態|じったい|keadaan sebenarnya
実情|じつじょう|situasi nyata
要因|よういん|faktor penyebab
兆候|ちょうこう|tanda awal
懸念|けねん|kekhawatiran
措置|そち|tindakan penanganan
手段|しゅだん|cara atau sarana
経緯|けいい|kronologi atau latar belakang
所見|しょけん|temuan atau pendapat berdasarkan pemeriksaan
見込み|みこみ|perkiraan atau prospek
人手不足|ひとでぶそく|kekurangan tenaga kerja
勤務表|きんむひょう|jadwal kerja
交替勤務|こうたいきんむ|kerja bergilir atau shift
時間外労働|じかんがいろうどう|kerja lembur
有給休暇|ゆうきゅうきゅうか|cuti berbayar
労働時間|ろうどうじかん|jam kerja
就業規則|しゅうぎょうきそく|peraturan kerja perusahaan
労働契約|ろうどうけいやく|perjanjian kerja
雇用条件|こようじょうけん|syarat pekerjaan
労働条件|ろうどうじょうけん|kondisi kerja
欠勤|けっきん|absen kerja
遅刻|ちこく|datang terlambat
早退|そうたい|pulang lebih awal
交代要員|こうたいよういん|pekerja pengganti
出勤簿|しゅっきんぼ|daftar kehadiran
勤怠管理|きんたいかんり|pengelolaan kehadiran
職場環境|しょくばかんきょう|lingkungan tempat kerja
職場巡視|しょくばじゅんし|inspeksi keliling tempat kerja
相談窓口|そうだんまどぐち|layanan konsultasi
苦情対応|くじょうたいおう|penanganan keluhan
顧客満足度|こきゃくまんぞくど|tingkat kepuasan pelanggan
クレーム件数|クレームけんすう|jumlah keluhan pelanggan
顧客要求|こきゃくようきゅう|persyaratan pelanggan
取引先|とりひきさき|mitra bisnis
納入期限|のうにゅうきげん|batas waktu penyerahan barang
業務改善|ぎょうむかいぜん|perbaikan kegiatan kerja
業務遂行|ぎょうむすいこう|pelaksanaan tugas
業務指示|ぎょうむしじ|instruksi pekerjaan
業務量|ぎょうむりょう|volume pekerjaan
分別収集|ぶんべつしゅうしゅう|pengumpulan sampah terpilah
資源ごみ|しげんごみ|sampah yang dapat didaur ulang
可燃ごみ|かねんごみ|sampah yang dapat dibakar
不燃ごみ|ふねんごみ|sampah yang tidak dapat dibakar
防災用品|ぼうさいようひん|perlengkapan kesiapsiagaan bencana
避難場所|ひなんばしょ|lokasi evakuasi
自治体|じちたい|pemerintah daerah
在留資格|ざいりゅうしかく|status izin tinggal
在留期間|ざいりゅうきかん|masa izin tinggal
在留カード|ざいりゅうカード|kartu izin tinggal
転入届|てんにゅうとどけ|laporan pindah masuk
転出届|てんしゅつとどけ|laporan pindah keluar
健康保険|けんこうほけん|asuransi kesehatan
社会保険|しゃかいほけん|asuransi sosial
雇用保険|こようほけん|asuransi ketenagakerjaan
労災保険|ろうさいほけん|asuransi kecelakaan kerja
年末調整|ねんまつちょうせい|penyesuaian pajak akhir tahun
源泉徴収|げんせんちょうしゅう|pemotongan pajak pada sumber
住民税|じゅうみんぜい|pajak penduduk
給与明細|きゅうよめいさい|slip gaji
控除額|こうじょがく|jumlah potongan
手取り額|てどりがく|jumlah gaji bersih
扶養|ふよう|tanggungan finansial
歩留まり|ぶどまり|rendemen; persentase hasil terhadap bahan masuk
歩留り|ぶどまり|rendemen; tingkat hasil dari bahan masuk
HACCP|ハサップ|analisis bahaya dan titik kendali kritis
CCP|シーシーピー|titik kendali kritis
CL|シーエル|batas kritis
PRP|ピーアールピー|program prasyarat keamanan pangan
PDCA|ピーディーシーエー|siklus rencana, pelaksanaan, pemeriksaan, tindakan perbaikan
Plan|プラン|merencanakan
Do|ドゥー|melaksanakan
Check|チェック|memeriksa hasil
Act|アクト|menindaklanjuti atau memperbaiki
OSHMS|オーエスエイチエムエス|sistem manajemen keselamatan dan kesehatan kerja
OHSMS|オーエイチエスエムエス|sistem manajemen keselamatan dan kesehatan kerja
OHSAS|オーエイチエスエーエス|seri standar manajemen keselamatan dan kesehatan kerja
ISO|アイエスオー|Organisasi Internasional untuk Standardisasi
ISO 22000|アイエスオーニマンニセン|standar sistem manajemen keamanan pangan
ISO 45001|アイエスオーヨンマンゴセンイチ|standar sistem manajemen keselamatan dan kesehatan kerja
5S|ゴエス|seiri, seiton, seiso, seiketsu, shitsuke
整理|せいり|memilah dan menyingkirkan barang yang tidak diperlukan
整頓|せいとん|menata barang agar mudah digunakan
清掃|せいそう|membersihkan tempat dan peralatan kerja
清潔|せいけつ|menjaga kondisi bersih
躾|しつけ|membiasakan disiplin kerja
しつけ|しつけ|membiasakan disiplin kerja
QC|キューシー|pengendalian mutu
QC七つ道具|キューシーななつどうぐ|tujuh alat pengendalian mutu
パレート図|パレートず|diagram Pareto
ヒストグラム|ヒストグラム|histogram
FIFO|ファイフォ|barang masuk pertama keluar pertama
FEFO|フィーフォ|barang dengan batas waktu terdekat keluar pertama
トレーサビリティ|トレーサビリティ|ketertelusuran
トレースバック|トレースバック|penelusuran ke asal atau tahap sebelumnya
トレースフォワード|トレースフォワード|penelusuran ke tujuan atau tahap berikutnya
ロット|ロット|kelompok produk atau bahan dengan identitas batch
OJT|オージェーティー|pelatihan langsung di tempat kerja
OFF-JT|オフジェーティー|pelatihan di luar pekerjaan rutin
KYT|ケーワイティー|pelatihan antisipasi bahaya
KY活動|ケーワイかつどう|kegiatan antisipasi bahaya
ヒヤリハット|ヒヤリハット|kejadian nyaris celaka
報連相|ほうれんそう|pelaporan, komunikasi, konsultasi
報告|ほうこく|pelaporan
連絡|れんらく|komunikasi atau penyampaian informasi
相談|そうだん|konsultasi
5W1H|ゴダブリューワンエイチ|apa, siapa, kapan, di mana, mengapa, bagaimana
SOP|エスオーピー|prosedur operasi standar
SSOP|エスエスオーピー|prosedur operasi standar sanitasi
GMP|ジーエムピー|cara produksi yang baik
ATP検査|エーティーピーけんさ|pengujian ATP untuk indikator kebersihan permukaan
パーセント|パーセント|persen atau per seratus`;
const OREN_EXTRA_VOCAB=OREN_EXTRA_VOCAB_RAW.split('\n').map(line=>{const [jp,y,id]=line.split('|');return {jp,y,id};});

const examModeText=(id,jv,ja)=>{try{if(typeof LANG!=='undefined')return LANG==='ja'?ja:LANG==='jv'?jv:id;}catch(_){}return id;};
function runningExamModes(){
 const modes=[];
 try{if(typeof bab!=='undefined'&&bab.mode==='q')modes.push(bab.chatMode||'serious');}catch(_){}
 try{if(typeof exam!=='undefined'&&exam.mode==='q'&&!exam.submitted)modes.push(exam.chatMode||'serious');}catch(_){}
 try{if(typeof window.tg2V1ExamModes==='function')modes.push(...window.tg2V1ExamModes());}catch(_){modes.push('serious');}
 return modes;
}
window.tg2ExamChatNotify=()=>document.dispatchEvent(new Event('tg2-exam-state'));
window.tg2ExamReferenceAllowed=(mode,enabled)=>mode==='study'&&enabled===true;
window.tg2ExamLiveReference=(mode,enabled,render)=>window.tg2ExamReferenceAllowed(mode,enabled)?'<div class="tg2-live-ref" data-tg2-live-reference>'+render()+'</div>':'';
window.tg2ExamChatBadge=(mode,refs)=>'<span class="tg2-exam-chat-badge" data-chat-mode="'+(mode==='study'?'study':'serious')+'">'+(mode==='study'?examModeText('Chatbot diizinkan','Chatbot diidini','チャットボット許可')+' · '+(refs===true?examModeText('Referensi aktif','Referensi aktif','参照あり'):examModeText('Referensi nonaktif','Referensi mati','参照なし')):examModeText('Chatbot dilarang','Chatbot dilarang','チャットボット禁止'))+'</span>';
window.tg2ChooseExamChat=function(onChoose){
 if(document.getElementById('tg2-exam-chat-dialog'))return;
 const T=examModeText, previous=document.activeElement, modal=document.createElement('dialog');
 modal.id='tg2-exam-chat-dialog';modal.setAttribute('aria-labelledby','tg2-exam-chat-title');modal.setAttribute('aria-modal','true');
 const ongoing=runningExamModes().length>0;
 modal.innerHTML='<div class="tg2-exam-chat-inner"><h2 id="tg2-exam-chat-title">'+T('Pengaturan sebelum ujian','Setelan sadurunge ujian','試験前の設定')+'</h2>'+
 (ongoing?'<p>'+T('Masih ada ujian yang berjalan. Selesaikan atau keluar dari ujian sebelumnya terlebih dahulu.','Isih ana ujian sing mlaku. Rampungna utawa metu saka ujian sadurunge dhisik.','進行中の試験があります。先に終了してください。')+'</p>':
 '<p>'+T('Pilih mode dan izin referensi materi. Pilihan terkunci sampai ujian selesai.','Pilih mode lan izin referensi materi. Pilihan dikunci nganti ujian rampung.','学習モードと教材参照を選択してください。試験中は変更できません。')+'</p>'+
 '<label class="tg2-exam-ref-option"><input type="checkbox" data-exam-references checked><span><strong>'+T('Tampilkan referensi materi saat ujian','Tampilke referensi materi nalika ujian','試験中に教材参照を表示')+'</strong><small>'+T('Hanya untuk Mode Belajar. Bab dan halaman dapat dibuka tanpa mengakhiri ujian.','Mung Mode Sinau. Bab lan kaca bisa dibukak tanpa mungkasi ujian.','学習モードのみ。試験を終了せずに教材のページを開けます。')+'</small></span></label>'+
 '<button type="button" class="tg2-exam-chat-choice" data-chat-choice="study"><strong>💬 '+T('Mode Belajar — Chatbot diizinkan','Mode Sinau — Chatbot diidini','学習モード — チャットボット許可')+'</strong><span>'+T('Cari arti kotoba sambil mengerjakan soal.','Goleki arti kotoba sinambi nggarap soal.','問題を解きながら語彙を調べる。')+'</span></button>'+
 '<button type="button" class="tg2-exam-chat-choice" data-chat-choice="serious"><strong>🔒 '+T('Mode Serius — Chatbot dilarang','Mode Serius — Chatbot dilarang','本番モード — チャットボット禁止')+'</strong><span>'+T('Latihan tanpa chatbot dan referensi materi.','Latihan tanpa chatbot lan referensi materi.','チャットボットと教材参照なしで練習する。')+'</span></button>')+
 '<button type="button" class="tg2-exam-chat-cancel" data-chat-choice="cancel">'+T('Batal','Batal','キャンセル')+'</button></div>';
 let closed=false;function close(mode){if(closed)return;closed=true;if(modal.open&&typeof modal.close==='function')modal.close();modal.remove();previous?.focus?.();if(mode==='study'||mode==='serious')onChoose(mode,window.tg2ExamReferenceAllowed(mode,modal.querySelector('[data-exam-references]')?.checked===true));}
 modal.addEventListener('cancel',e=>{e.preventDefault();close('cancel');});
 modal.addEventListener('click',e=>{const b=e.target.closest('[data-chat-choice]');if(b)close(b.dataset.chatChoice);});
 document.body.append(modal);if(typeof modal.showModal==='function')modal.showModal();else modal.setAttribute('open','');modal.querySelector('[data-chat-choice]')?.focus();
};
const examChatStyle=document.createElement('style');examChatStyle.textContent=
 '#tg2-exam-chat-dialog{width:min(440px,calc(100vw - 32px));max-height:calc(100dvh - 32px);margin:auto;padding:0;border:1px solid var(--line,#d1dce3);border-radius:18px;background:var(--card,#fff);color:var(--ink,#15283b);box-shadow:0 18px 70px #0005;z-index:2147483646;overflow:auto;font:inherit}#tg2-exam-chat-dialog::backdrop{background:#101e2bc0;backdrop-filter:blur(3px)}#tg2-exam-chat-dialog .tg2-exam-chat-inner{padding:20px;display:grid;gap:12px}#tg2-exam-chat-dialog h2{margin:0;font-size:1.25rem}#tg2-exam-chat-dialog p{margin:0;line-height:1.5;color:var(--muted,#526478)}#tg2-exam-chat-dialog button{font:inherit;cursor:pointer;min-height:44px}#tg2-exam-chat-dialog .tg2-exam-chat-choice{text-align:left;padding:14px;border:1px solid var(--line,#becbd4);background:var(--card,#fff);color:var(--ink,#15283b);border-radius:12px;display:grid;gap:5px;line-height:1.4}#tg2-exam-chat-dialog .tg2-exam-chat-choice:hover,#tg2-exam-chat-dialog button:focus-visible{outline:2px solid var(--accent,#dd7625);outline-offset:2px}#tg2-exam-chat-dialog .tg2-exam-chat-choice span{font-size:.88rem;color:var(--muted,#526478)}#tg2-exam-chat-dialog .tg2-exam-chat-cancel{border:0;background:transparent;color:var(--ink,#15283b);font-weight:600}.tg2-exam-chat-badge{display:inline-flex;align-items:center;font-size:.76rem;font-weight:700;border-radius:999px;padding:5px 10px;color:#7c3913;background:#fff0dc;white-space:normal}.tg2-exam-chat-badge[data-chat-mode=study]{color:#12613c;background:#def5e7}';
examChatStyle.textContent+='#tg2-exam-chat-dialog .tg2-exam-ref-option{display:flex;gap:10px;align-items:flex-start;border:1px solid var(--line,#d1dce3);border-radius:12px;padding:12px;cursor:pointer}#tg2-exam-chat-dialog .tg2-exam-ref-option input{flex:0 0 auto;width:20px;height:20px;margin:2px 0;accent-color:#16857e}#tg2-exam-chat-dialog .tg2-exam-ref-option span{display:grid;gap:4px;line-height:1.4}#tg2-exam-chat-dialog .tg2-exam-ref-option small{color:var(--muted,#526478)}.tg2-live-ref{margin:10px 0 14px}.tg2-live-ref .tg2-ref{margin:0}';
document.head.append(examChatStyle);

window.tg2OrenSetup=async function({client,uid}){
 if(document.getElementById('tg2-oren'))return;
 let entries=[],material=[];
 try{if(typeof STUDY_VOCAB!=='undefined')entries.push(...STUDY_VOCAB);if(typeof VOCAB!=='undefined')entries.push(...VOCAB);if(typeof EVX!=='undefined')entries.push(...EVX);if(typeof MATERI!=='undefined'&&typeof gv==='function')material=MATERI.map(p=>({p:p.p,terms:(p.v||[]).map(i=>gv(i)?.jp).filter(Boolean)}));}catch(err){console.warn('TG2 Oren dictionary setup',err);}
 entries.push(...OREN_EXTRA_VOCAB);
 const index=createIndex(entries,material);let aiReady=false,aiAllowed=false,busy=false,mode='local',selected='',lastText='',imageData='',preparing=false,attachmentEpoch=0,chatEpoch=0;
 const root=document.createElement('div');root.id='tg2-oren';root.hidden=true;
 const style=document.createElement('style');style.textContent=`
 #tg2-oren{position:fixed;z-index:2147400000;right:max(16px,env(safe-area-inset-right));bottom:max(18px,env(safe-area-inset-bottom));font-family:inherit;color:var(--ink,#15283b)}#tg2-oren[hidden],#tg2-oren [hidden]{display:none!important}
 #tg2-oren button,#tg2-oren select,#tg2-oren textarea{font:inherit}#tg2-oren button{cursor:pointer}#tg2-oren .oren-launch{width:58px;height:58px;border:1px solid #e8a455;border-radius:50%;background:#ffead0;color:#793c08;font-size:29px;box-shadow:0 7px 26px #0004;display:grid;place-items:center;touch-action:manipulation}
 #tg2-oren .oren-panel{width:min(390px,calc(100vw - 32px));height:min(580px,72dvh);max-height:calc(100dvh - 88px);display:flex;flex-direction:column;border:1px solid var(--line,#d2dce5);border-radius:20px;overflow:hidden;background:var(--card,#fff);box-shadow:0 16px 54px #0005;margin-bottom:10px}
 #tg2-oren .oren-header{background:#233a46;color:#fff;display:flex;align-items:center;gap:10px;padding:11px 14px}#tg2-oren .oren-avatar{font-size:23px}#tg2-oren .oren-title{font-weight:750;font-size:16px}#tg2-oren .oren-sub{font-size:11px;color:#d4e1e5}#tg2-oren .oren-header button{margin-left:auto;border:0;background:transparent;color:white;font-size:24px;padding:2px 8px}
 #tg2-oren .oren-toolbar{padding:9px 12px;border-bottom:1px solid var(--line,#ddd);display:flex;flex-wrap:wrap;align-items:center;gap:7px}#tg2-oren .oren-chip{border:1px solid var(--line,#c9d5db);border-radius:9px;background:var(--card,#fff);color:var(--ink,#15283b);padding:7px 10px;font-size:12px;min-height:34px}#tg2-oren .oren-chip[aria-pressed=true]{background:#e6f5ed;border-color:#378162;color:#145e40;font-weight:700}#tg2-oren .oren-chip:disabled{opacity:.52;cursor:default}
 #tg2-oren .oren-status{font-size:11px;color:var(--muted,#526478);padding:6px 12px;border-bottom:1px solid var(--line,#ddd)}#tg2-oren .oren-log{flex:1;overflow:auto;overscroll-behavior:contain;padding:12px;display:flex;flex-direction:column;gap:10px;scrollbar-width:thin;min-height:0}
 #tg2-oren .oren-message{border-radius:12px;padding:10px 12px;font-size:14px;line-height:1.5;white-space:pre-wrap;overflow-wrap:anywhere;max-width:95%;background:var(--bg,#f1f5f8);border:1px solid var(--line,#dbe4e9)}#tg2-oren .oren-message.user{align-self:flex-end;background:#e5f1ff;color:#193e72;border-color:#cfdef3}
 #tg2-oren .oren-entry{padding:6px 0;border-bottom:1px solid var(--line,#dbe4e9)}#tg2-oren .oren-entry:last-child{border-bottom:0}#tg2-oren .oren-entry strong{display:block;font-size:18px;line-height:1.35}#tg2-oren .oren-read{font-size:12px;color:var(--muted,#526478)}#tg2-oren .oren-entry button{margin-top:5px;font-size:11px}
 #tg2-oren .oren-form{display:flex;gap:8px;padding:10px;border-top:1px solid var(--line,#ddd);align-items:end}#tg2-oren textarea{resize:none;min-height:42px;max-height:85px;flex:1;min-width:0;border:1px solid var(--line,#cbd5df);border-radius:12px;padding:10px;color:var(--ink,#15283b);background:var(--card,#fff);font-size:16px;line-height:1.3}#tg2-oren .oren-send{border:0;border-radius:10px;background:#dd7625;color:white;padding:12px 14px;font-weight:700;min-height:44px}#tg2-oren .oren-send:disabled{opacity:.5}#tg2-oren .oren-select-tools{padding:0 10px 10px;display:flex;flex-wrap:wrap;gap:7px;justify-content:space-between}#tg2-oren .oren-attachment{display:flex;align-items:center;gap:8px;padding:8px 10px;border-top:1px solid var(--line,#ddd);font-size:12px}#tg2-oren .oren-attachment img{height:64px;max-width:100px;object-fit:contain;border-radius:6px}#tg2-oren .oren-attachment span{flex:1} 
 @media(max-width:520px){#tg2-oren{right:10px;bottom:max(12px,env(safe-area-inset-bottom))}#tg2-oren .oren-panel{width:min(390px,calc(100vw - 20px));height:min(560px,72dvh)}#tg2-oren .oren-launch{width:52px;height:52px}}
 `;document.head.append(style);
 root.innerHTML='<section class="oren-panel" role="dialog" aria-label="Kang Oren AI" hidden><header class="oren-header"><span class="oren-avatar" aria-hidden="true">😸</span><div><div class="oren-title">Kang Oren AI</div><div class="oren-sub">Asisten belajar TG2</div></div><button type="button" data-close aria-label="Tutup chatbot">×</button></header><div class="oren-toolbar"><button type="button" class="oren-chip" data-local aria-pressed="true">Kamus kilat</button><button type="button" class="oren-chip" data-ai aria-pressed="false" disabled>AI online</button><select class="oren-chip" aria-label="Bahasa jawaban" data-lang><option value="id">Indonesia</option><option value="jv">Jawa</option></select></div><div class="oren-status" data-status></div><div class="oren-log" role="log" aria-live="polite"></div><div class="oren-attachment" data-attachment hidden><img data-preview alt="Pratinjau screenshot"><span>Screenshot akan dikirim ke OpenAI saat menekan Kirim.</span><button type="button" class="oren-chip" data-remove aria-label="Hapus screenshot">×</button></div><form class="oren-form"><textarea rows="1" maxlength="1200" placeholder="職長, 歩留り, arti kata…" aria-label="Tanyakan kosakata atau soal"></textarea><button type="submit" class="oren-send">Kirim</button></form><div class="oren-select-tools"><button type="button" data-selected class="oren-chip" disabled>Pakai teks terpilih</button><button type="button" data-upload class="oren-chip" disabled hidden>📷 Screenshot</button><input type="file" data-file accept="image/jpeg,image/png,image/webp" hidden><button type="button" data-clear class="oren-chip">Hapus chat</button></div></section><button type="button" class="oren-launch" title="Kang Oren AI" aria-label="Buka Kang Oren AI" aria-expanded="false">😸</button>';document.body.append(root);
 const $=s=>root.querySelector(s),panel=$('.oren-panel'),launch=$('.oren-launch'),log=$('.oren-log'),input=$('textarea'),send=$('.oren-send'),status=$('[data-status]'),idLang=$('[data-lang]');
 const locale=(id,jv)=>idLang.value==='jv'?jv:id;
 function state(){status.textContent=index.all.length.toLocaleString('id-ID')+' kosakata lokal · '+(aiReady?'AI online · tanpa batas harian':aiAllowed?'AI online belum diaktifkan':'Kamus lokal gratis');$('[data-ai]').disabled=!aiReady||busy;$('[data-upload]').hidden=!aiAllowed;$('[data-upload]').disabled=!aiReady||busy||preparing;send.disabled=busy||preparing;$('[data-local]').disabled=busy;root.querySelector('[data-local]').setAttribute('aria-pressed',String(mode==='local'));root.querySelector('[data-ai]').setAttribute('aria-pressed',String(mode==='ai'));}
 function append(text,user=false){const el=document.createElement('div');el.className='oren-message'+(user?' user':'');if(text)el.textContent=text;log.append(el);while(log.children.length>60)log.firstElementChild.remove();log.scrollTop=log.scrollHeight;return el;}
 function clearAttachment(){attachmentEpoch++;imageData='';$('[data-preview]').removeAttribute('src');$('[data-attachment]').hidden=true;$('[data-file]').value='';}
 function reset(){chatEpoch++;clearAttachment();log.replaceChildren();append('Ketik kotoba Jepang, hiragana, romaji, utawa artinya. Kamus kilat menjawab tanpa API dari materi TG2 dan kamus tambahan yang sudah dimuat.');}
 function open(yes){panel.hidden=!yes;launch.setAttribute('aria-expanded',String(yes));if(yes)input.focus();else launch.focus();}
 function blocked(){return !document.documentElement.classList.contains('tg2-signed-in')||runningExamModes().some(m=>m!=='study');}
 function sync(){const hide=blocked();root.hidden=hide;if(hide){chatEpoch++;clearAttachment();panel.hidden=true;launch.setAttribute('aria-expanded','false');selected='';$('[data-selected]').disabled=true;}}
 const nav=document.querySelector('.wrap nav');if(nav)new MutationObserver(sync).observe(nav,{subtree:true,childList:true,attributes:true,attributeFilter:['aria-selected']});new MutationObserver(sync).observe(document.documentElement,{attributes:true,attributeFilter:['class']});document.addEventListener('tg2-exam-state',sync);sync();reset();state();
 launch.onclick=()=>{if(!blocked())open(panel.hidden);};$('[data-close]').onclick=()=>open(false);$('[data-clear]').onclick=reset;$('[data-local]').onclick=()=>{mode='local';clearAttachment();state();input.focus();};$('[data-ai]').onclick=()=>{if(aiReady){mode='ai';state();input.focus();}};
 async function attachImage(file){
  if(blocked()||!aiReady||busy||preparing||!file)return;
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>12000000){append('Pilih PNG, JPG, atau WebP dengan ukuran maksimal 12 MB.');return;}
  clearAttachment();const epoch=attachmentEpoch;preparing=true;state();let url='';
  try{
   url=URL.createObjectURL(file);const img=new Image();img.src=url;await img.decode();
   if(!img.naturalWidth||!img.naturalHeight||img.naturalWidth*img.naturalHeight>50000000)throw Error('size');
   const canvas=document.createElement('canvas'),scale=Math.min(1,1800/Math.max(img.naturalWidth,img.naturalHeight));
   canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
   const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
   let data=canvas.toDataURL('image/jpeg',.9);for(const q of [.78,.66,.55,.44]){if(data.length<=1900000)break;data=canvas.toDataURL('image/jpeg',q);}
   if(data.length>1900000||!data.startsWith('data:image/jpeg;base64,'))throw Error('size');
   if(blocked()||!aiReady||epoch!==attachmentEpoch)return;
   imageData=data;mode='ai';$('[data-preview]').src=data;$('[data-attachment]').hidden=false;input.focus();
  }catch(_){if(!blocked()&&epoch===attachmentEpoch)append('Gambar tidak dapat dibaca. Coba crop atau screenshot ulang.');}
  finally{if(url)URL.revokeObjectURL(url);preparing=false;$('[data-file]').value='';state();}
 }
 $('[data-upload]').onclick=()=>{if(!blocked()&&aiReady&&!busy&&!preparing)$('[data-file]').click();};
 $('[data-file]').onchange=e=>attachImage(e.target.files?.[0]);
 $('[data-remove]').onclick=()=>{clearAttachment();state();};
 input.addEventListener('paste',e=>{if(blocked()||!aiReady||busy||preparing)return;const file=[...(e.clipboardData?.files||[])].find(f=>f.type.startsWith('image/'));if(file){e.preventDefault();attachImage(file);}});
 document.addEventListener('selectionchange',()=>{if(blocked())return;const sel=window.getSelection();const node=sel?.anchorNode?.parentElement;if(node?.closest('#materi,#vocab,#kanji,#babBox,#examBox,#v1-public .v1box,#v1-private .v1box')&&String(sel).trim()){selected=String(sel).trim().slice(0,1200);$('[data-selected]').disabled=false;}});
 $('[data-selected]').onclick=()=>{if(!blocked()&&selected){input.value=selected;input.focus();}};
 function entry(result){const el=append(result.kind==='exact'?locale('Hasil kamus TG2','Asil kamus TG2'):result.kind==='parts'?locale('Pecahan kosakata (bukan terjemahan kalimat penuh)','Pecahan kosakata (dudu jarwan ukara lengkap)'):result.kind==='related'?locale('Kosakata terkait','Kosakata sing cocog'):locale('Belum ditemukan dalam kamus TG2. Coba kata yang lebih pendek atau hiragana.','Durung ketemu neng kamus TG2. Coba tembung luwih cendhak utawa hiragana.'));
  for(const v of result.items){const row=document.createElement('div');row.className='oren-entry';const jp=document.createElement('strong');jp.lang='ja';jp.setAttribute('translate','no');jp.classList.add('notranslate');jp.textContent=v.jp;row.append(jp);if(v.y){const reading=document.createElement('div');reading.className='oren-read';reading.textContent=v.y+' · '+romaji(v.y);row.append(reading);}const desc=document.createElement('div');let meaning=v.id;if(idLang.value==='jv'&&typeof jaw==='function')meaning=jaw(v.id);desc.textContent=meaning;row.append(desc);
   const page=[...v.pages].sort((a,b)=>a-b)[0];if(page){const b=document.createElement('button');b.type='button';b.className='oren-chip';b.setAttribute('data-tg2-ref-page',String(page));b.textContent=locale('Buka materi · Hal. ','Bukak materi · Kaca ')+(page-9);row.append(b);}else if(v.chapter){const note=document.createElement('small');note.textContent='Bab '+v.chapter;row.append(note);}el.append(row);}
  if(result.unknown.length){const note=document.createElement('small');note.textContent=locale('Bagian belum dikenali: ','Bagean durung dikenal: ')+result.unknown.join('');el.append(note);}log.scrollTop=log.scrollHeight;
 }
 root.querySelector('form').addEventListener('submit',async e=>{
  e.preventDefault();if(blocked()||busy||preparing)return;
  const image=imageData,val=input.value.trim()||(image?'Jelaskan soal pada screenshot langkah demi langkah.':'');
  if(!val)return;
  if(mode==='ai'&&!aiReady){append('AI online belum aktif. Gunakan Kamus kilat.');return;}
  input.value='';lastText=val;clearAttachment();append(val+(image?'\n📷 Screenshot terlampir':''),true);
  if(mode==='local'){entry(searchIndex(index,val));return;}
  const epoch=chatEpoch;busy=true;state();const reply=append(image?'Menganalisis screenshot…':'Menganalisis pertanyaan…');
  try{
   const {data,error}=await client.functions.invoke('tg2-oren-chat',{body:{mode:'chat',text:val,lang:idLang.value,...(image?{image}:{})}});
   if(blocked()||epoch!==chatEpoch){reply.remove();return;}
   if(error||!data?.text){
    let message='AI online tidak tersedia. Coba lagi atau gunakan Kamus kilat.';
    if(error?.context?.status===429)message='Layanan AI sedang membatasi permintaan. Coba lagi nanti.';
    reply.textContent=message;return;
   }
   reply.textContent=data.text;
  }catch(_){if(blocked()||epoch!==chatEpoch)reply.remove();else reply.textContent='Koneksi AI gagal. Coba Kamus kilat.';}
  finally{busy=false;state();sync();log.scrollTop=log.scrollHeight;}
 });
 input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();root.querySelector('form').requestSubmit();}});
 idLang.value=document.getElementById('langBtn')?.value==='jv'?'jv':'id';
 try{const {data,error}=await client.from('tg2_v1_access').select('owner_id').eq('owner_id',uid).maybeSingle();if(!error&&data?.owner_id===uid){const r=await client.functions.invoke('tg2-oren-chat',{body:{mode:'status'}});aiAllowed=!r.error&&r.data?.allowed===true;aiReady=aiAllowed&&r.data?.enabled===true&&r.data?.vision===true;}}catch(_){}state();
};
})();