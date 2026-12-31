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
 const all=[...map.values()],aliases=new Map(),keys=new Map();
 for(const v of all){
  const jp=normalize(v.jp),y=normalize(v.y),r=normalize(romaji(v.y)),id=normalize(v.id);
  keys.set(v,{jp,y,r,id});
  for(const k of new Set([y,r,r.replace(/'/g,''),id])){if(!k)continue;const list=aliases.get(k);if(list){if(list.length<6)list.push(v);}else aliases.set(k,[v]);}
 }
 return {map,all,aliases,keys};
}
function searchIndex(index,input){
 const text=String(input||'').trim().slice(0,1200);
 const japanese=text.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー々\dＡ-ＺA-Z]+(?:[・／%％σ]+[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー々\dＡ-ＺA-Z]+)*/gu)||[];
 const japaneseText=japanese.filter(hasJP).join('');
 const query=(hasJP(text)?japaneseText||text:text.replace(/^(arti(?:nya)?|tegese|makna|terjemahkan|apa arti(?:nya)?|apa itu|bahasa jepang(?:nya)?)\s*/i,'').replace(/\s*(artine\s*opo|artinya\s*apa|opo|apa)\??$/i,'')).trim();
 const k=normalize(query).replace(/[？?。!！]$/u,'');if(!k)return {kind:'none',items:[],unknown:[]};
 const direct=index.map.get(k);
 if(direct)return {kind:'exact',items:[direct],unknown:[]};
 const aliases=index.aliases.get(k)||[];
 if(aliases.length)return {kind:'exact',items:aliases.slice(0,6),unknown:[]};
 if(hasJP(query)){
  const segments=[],unknown=[];let j=0;while(j<k.length){let hit=null;for(let n=Math.min(24,k.length-j);n>=1;n--){const v=index.map.get(k.slice(j,j+n));if(v){hit={v,n};break;}}if(hit){if(!segments.includes(hit.v))segments.push(hit.v);j+=hit.n;}else{const c=k[j++];if(!/[のはがをにでともへやかねよ・。、「」！？\d]/u.test(c))unknown.push(c);}}
  if(segments.length)return {kind:'parts',items:segments.slice(0,10),unknown:[...new Set(unknown)].slice(0,20)};
 }
 const found=index.all.filter(v=>{const n=index.keys.get(v);return n.jp.includes(k)||n.y.includes(k)||n.id.includes(k)||(!hasJP(query)&&(n.r.includes(k)||n.r.replace(/'/g,'').includes(k)));}).sort((a,b)=>a.jp.length-b.jp.length);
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
パーセント|パーセント|persen atau per seratus
食品|しょくひん|pangan; makanan
食品衛生|しょくひんえいせい|higiene pangan
食品衛生法|しょくひんえいせいほう|undang-undang higiene pangan
食品表示法|しょくひんひょうじほう|undang-undang pelabelan pangan
食品安全基本法|しょくひんあんぜんきほんほう|undang-undang dasar keamanan pangan
営業許可|えいぎょうきょか|izin usaha
営業届出|えいぎょうとどけで|pemberitahuan kegiatan usaha
保健所|ほけんじょ|pusat kesehatan masyarakat
食品衛生責任者|しょくひんえいせいせきにんしゃ|penanggung jawab higiene pangan
食品衛生監視員|しょくひんえいせいかんしいん|petugas pengawas higiene pangan
衛生管理者|えいせいかんりしゃ|pengelola kesehatan kerja
食品添加物|しょくひんてんかぶつ|bahan tambahan pangan
保存料|ほぞんりょう|pengawet pangan
着色料|ちゃくしょくりょう|pewarna pangan
甘味料|かんみりょう|pemanis
酸味料|さんみりょう|pengatur rasa asam
増粘剤|ぞうねんざい|pengental
乳化剤|にゅうかざい|pengemulsi
安定剤|あんていざい|penstabil
膨張剤|ぼうちょうざい|bahan pengembang
香料|こうりょう|perisa atau pewangi pangan
酸化防止剤|さんかぼうしざい|antioksidan
発色剤|はっしょくざい|bahan pembentuk atau penstabil warna
加工助剤|かこうじょざい|bahan pembantu pengolahan
使用基準|しようきじゅん|standar penggunaan
使用量|しようりょう|jumlah penggunaan
残存量|ざんそんりょう|jumlah yang tersisa
基準値|きじゅんち|nilai standar
上限値|じょうげんち|nilai batas atas
下限値|かげんち|nilai batas bawah
閾値|いきち|nilai ambang
規制|きせい|regulasi atau pembatasan
法令|ほうれい|peraturan perundang-undangan
法令遵守|ほうれいじゅんしゅ|kepatuhan hukum
罰則|ばっそく|ketentuan sanksi atau hukuman
義務|ぎむ|kewajiban
義務化|ぎむか|pemberlakuan sebagai kewajiban
認証|にんしょう|sertifikasi atau autentikasi
認定|にんてい|pengakuan resmi
規格|きかく|spesifikasi atau standar
規程|きてい|ketentuan internal
規定|きてい|ketentuan yang ditetapkan
規則|きそく|peraturan
指針|ししん|pedoman
指標|しひょう|indikator
監査|かんさ|audit
内部監査|ないぶかんさ|audit internal
外部監査|がいぶかんさ|audit eksternal
審査|しんさ|pemeriksaan atau penilaian kelayakan
届出|とどけで|pemberitahuan resmi
申請|しんせい|permohonan resmi
許可|きょか|izin
承認|しょうにん|persetujuan
認可|にんか|otorisasi resmi
有効期限|ゆうこうきげん|masa berlaku
改正|かいせい|revisi peraturan
施行|しこう|pemberlakuan peraturan
遵守事項|じゅんしゅじこう|ketentuan yang wajib dipatuhi
衛生|えいせい|higiene atau kebersihan
衛生的|えいせいてき|higienis
不衛生|ふえいせい|tidak higienis
汚染|おせん|kontaminasi
汚れ|よごれ|kotoran
清浄|せいじょう|bersih atau bebas kotoran
殺菌|さっきん|membunuh mikroorganisme
滅菌|めっきん|sterilisasi
除菌|じょきん|mengurangi atau menyingkirkan mikroorganisme
抗菌|こうきん|menghambat pertumbuhan bakteri
消毒|しょうどく|disinfeksi
洗浄|せんじょう|pencucian
乾燥|かんそう|pengeringan
乾燥状態|かんそうじょうたい|keadaan kering
湿潤|しつじゅん|keadaan lembap atau basah
拭き取り|ふきとり|mengelap atau menyeka
泡洗浄|あわせんじょう|pembersihan menggunakan busa
高圧洗浄|こうあつせんじょう|pencucian bertekanan tinggi
洗剤|せんざい|deterjen
中性洗剤|ちゅうせいせんざい|deterjen netral
アルカリ性|アルカリせい|bersifat basa
酸性|さんせい|bersifat asam
中性|ちゅうせい|bersifat netral
酸|さん|asam
アルカリ|アルカリ|basa atau alkali
水素イオン濃度|すいそイオンのうど|konsentrasi ion hidrogen
残留物|ざんりゅうぶつ|residu
汚水|おすい|air kotor
洗浄水|せんじょうすい|air pencucian
飲用水|いんようすい|air layak minum
使用水|しようすい|air yang digunakan
井戸水|いどみず|air sumur
水道水|すいどうすい|air keran
水質検査|すいしつけんさ|pemeriksaan kualitas air
排水|はいすい|air buangan atau pembuangan air
排水口|はいすいこう|lubang pembuangan air
水たまり|みずたまり|genangan air
床面|ゆかめん|permukaan lantai
壁面|へきめん|permukaan dinding
天井|てんじょう|langit-langit
作業台|さぎょうだい|meja kerja
調理台|ちょうりだい|meja persiapan makanan
流し台|ながしだい|bak cuci
手洗い場|てあらいば|tempat cuci tangan
洗面所|せんめんじょ|tempat mencuci muka
更衣室|こういしつ|ruang ganti
前室|ぜんしつ|ruang antara sebelum masuk
緩衝室|かんしょうしつ|ruang penyangga
エアシャワー|エアシャワー|ruang pembersih debu dengan hembusan udara
エアカーテン|エアカーテン|tirai udara
陽圧|ようあつ|tekanan positif
陰圧|いんあつ|tekanan negatif
換気|かんき|ventilasi atau pertukaran udara
通気|つうき|aliran udara
空調|くうちょう|pengondisian udara
フィルター|フィルター|filter
網戸|あみど|pintu atau jendela berjaring
隙間|すきま|celah
ホコリ|ホコリ|debu
粉じん|ふんじん|partikel debu
結露|けつろ|kondensasi
カビ|カビ|jamur kapang
害虫|がいちゅう|serangga hama
害獣|がいじゅう|hewan pengganggu
ネズミ|ネズミ|tikus
ハエ|ハエ|lalat
ゴキブリ|ゴキブリ|kecoak
ダニ|ダニ|tungau
捕獲|ほかく|penangkapan
駆除|くじょ|pemberantasan hama
侵入|しんにゅう|masuk tanpa diinginkan
繁殖|はんしょく|perkembangbiakan
繁殖場所|はんしょくばしょ|tempat berkembang biak
ふん|ふん|kotoran hewan
死骸|しがい|bangkai
誘引|ゆういん|menarik atau memancing datang
廃棄物|はいきぶつ|limbah
生ごみ|なまごみ|sampah organik basah
残渣|ざんさ|sisa atau residu produksi
廃液|はいえき|limbah cair
汚泥|おでい|lumpur limbah
回収容器|かいしゅうようき|wadah pengumpulan
密閉容器|みっぺいようき|wadah tertutup rapat
蓋|ふた|tutup wadah
容器|ようき|wadah
容器包装|ようきほうそう|wadah dan kemasan
使い捨て|つかいすて|sekali pakai
使い回し|つかいまわし|pemakaian bergantian atau berulang
専用|せんよう|khusus untuk suatu penggunaan
共用|きょうよう|digunakan bersama
手袋|てぶくろ|sarung tangan
ゴム手袋|ゴムてぶくろ|sarung tangan karet
使い捨て手袋|つかいすててぶくろ|sarung tangan sekali pakai
マスク|マスク|masker
帽子|ぼうし|topi
白衣|はくい|pakaian kerja putih
長靴|ながぐつ|sepatu bot
前掛け|まえかけ|celemek
エプロン|エプロン|celemek
ヘアネット|ヘアネット|jaring rambut
爪|つめ|kuku
指輪|ゆびわ|cincin
装飾品|そうしょくひん|aksesori perhiasan
絆創膏|ばんそうこう|plester luka
持ち込み禁止|もちこみきんし|dilarang membawa masuk
持ち出し禁止|もちだしきんし|dilarang membawa keluar
手荒れ|てあれ|kulit tangan kasar atau iritasi
傷口|きずぐち|bagian luka
化膿|かのう|bernanah
発熱|はつねつ|demam atau menghasilkan panas
下痢|げり|diare
嘔吐|おうと|muntah
腹痛|ふくつう|sakit perut
吐き気|はきけ|mual
咳|せき|batuk
くしゃみ|くしゃみ|bersin
感染症|かんせんしょう|penyakit infeksi
感染者|かんせんしゃ|orang yang terinfeksi
保菌者|ほきんしゃ|pembawa bakteri
検便|けんべん|pemeriksaan feses
陽性|ようせい|hasil positif
陰性|いんせい|hasil negatif
検体|けんたい|spesimen pemeriksaan
検出|けんしゅつ|deteksi
不検出|ふけんしゅつ|tidak terdeteksi
食中毒|しょくちゅうどく|keracunan pangan
集団食中毒|しゅうだんしょくちゅうどく|wabah keracunan pangan berkelompok
病原体|びょうげんたい|agen penyebab penyakit
微生物|びせいぶつ|mikroorganisme
細菌|さいきん|bakteri
ウイルス|ウイルス|virus
寄生虫|きせいちゅう|parasit
ノロウイルス|ノロウイルス|norovirus
サルモネラ菌|サルモネラきん|bakteri Salmonella
大腸菌|だいちょうきん|bakteri Escherichia coli
乳酸菌|にゅうさんきん|bakteri asam laktat
酵母|こうぼ|khamir (yeast)
芽胞|がほう|endospora
胞子|ほうし|spora
毒素|どくそ|toksin
感染型|かんせんがた|tipe infeksi
毒素型|どくそがた|tipe keracunan oleh toksin
食中毒菌|しょくちゅうどくきん|bakteri penyebab keracunan pangan
菌株|きんかぶ|galur mikroorganisme
培養|ばいよう|kultur mikroorganisme
培地|ばいち|media kultur
発育|はついく|pertumbuhan
増殖|ぞうしょく|perbanyakan
死滅|しめつ|kematian seluruh atau banyak mikroorganisme
不活化|ふかっか|inaktivasi
耐性|たいせい|resistensi
好気性|こうきせい|sifat memerlukan oksigen
嫌気性|けんきせい|sifat anaerob
潜在的|せんざいてき|berpotensi tersembunyi
腐敗|ふはい|pembusukan
変敗|へんぱい|kerusakan atau perubahan mutu makanan
変色|へんしょく|perubahan warna
異臭|いしゅう|bau tidak normal
異味|いみ|rasa tidak normal
発酵|はっこう|fermentasi
熟成|じゅくせい|pematangan
酸化|さんか|oksidasi
水分活性|すいぶんかっせい|aktivitas air
水分量|すいぶんりょう|jumlah air
湿度|しつど|kelembapan
相対湿度|そうたいしつど|kelembapan relatif
温度帯|おんどたい|rentang suhu
温度計|おんどけい|termometer
湿度計|しつどけい|higrometer
記録計|きろくけい|alat pencatat
温度上昇|おんどじょうしょう|kenaikan suhu
温度低下|おんどていか|penurunan suhu
冷蔵|れいぞう|pendinginan dalam lemari pendingin
冷凍|れいとう|pembekuan
解凍|かいとう|pencairan bahan beku
常温|じょうおん|suhu ruang
室温|しつおん|suhu ruangan
冷蔵庫|れいぞうこ|lemari pendingin
冷凍庫|れいとうこ|lemari pembeku
冷却|れいきゃく|pendinginan
凍結|とうけつ|pembekuan
霜|しも|bunga es atau embun beku
霜取り|しもとり|pencairan bunga es
加熱|かねつ|pemanasan
加熱不足|かねつぶそく|pemanasan tidak mencukupi
過加熱|かかねつ|pemanasan berlebih
加熱時間|かねつじかん|durasi pemanasan
加熱温度|かねつおんど|suhu pemanasan
保持時間|ほじじかん|waktu penahanan pada kondisi tertentu
余熱|よねつ|panas sisa
予熱|よねつ|pemanasan awal
蒸気|じょうき|uap
蒸煮|じょうしゃ|pemasakan dengan uap atau air
煮沸|しゃふつ|pendidihan
沸騰|ふっとう|mendidih
湯煎|ゆせん|pemanasan menggunakan rendaman air panas
冷水|れいすい|air dingin
氷水|こおりみず|air es
氷|こおり|es
自然解凍|しぜんかいとう|pencairan alami
流水解凍|りゅうすいかいとう|pencairan dengan air mengalir
冷蔵解凍|れいぞうかいとう|pencairan di lemari pendingin
冷却水|れいきゃくすい|air pendingin
熱伝導|ねつでんどう|konduksi panas
熱交換器|ねつこうかんき|alat penukar panas
殺菌温度|さっきんおんど|suhu proses pembunuhan mikroorganisme
耐熱温度|たいねつおんど|suhu ketahanan panas
熱履歴|ねつりれき|riwayat pemanasan
放冷|ほうれい|membiarkan mendingin
冷却工程|れいきゃくこうてい|tahap pendinginan
低温流通|ていおんりゅうつう|distribusi bersuhu rendah
コールドチェーン|コールドチェーン|rantai dingin
保存性|ほぞんせい|daya simpan
保存期間|ほぞんきかん|masa penyimpanan
賞味期限|しょうみきげん|batas mutu terbaik
消費期限|しょうひきげん|batas aman dikonsumsi sesuai ketentuan penyimpanan
開封|かいふう|membuka kemasan
未開封|みかいふう|belum dibuka
開封後|かいふうご|setelah kemasan dibuka
封緘|ふうかん|penyegelan kemasan
密封|みっぷう|penutupan rapat
密閉|みっぺい|penutupan kedap
水漏れ|みずもれ|kebocoran air
空気漏れ|くうきもれ|kebocoran udara
ピンホール|ピンホール|lubang kecil pada kemasan
破袋|はたい|kemasan kantong rusak atau sobek
破損|はそん|kerusakan fisik
変形|へんけい|perubahan bentuk
膨張|ぼうちょう|pengembangan atau pembengkakan
膨れ|ふくれ|bagian yang menggembung
へこみ|へこみ|penyok
折れ|おれ|lipatan atau patahan
欠け|かけ|bagian yang rompal
割れ|われ|retak atau pecah
傷|きず|goresan atau luka
異物|いぶつ|benda asing
混入|こんにゅう|masuk atau tercampur tanpa diinginkan
残留|ざんりゅう|tersisa
付着|ふちゃく|menempel
混在|こんざい|bercampur atau berada bersama
混同|こんどう|tertukar atau keliru menganggap sama
取り違え|とりちがえ|kesalahan mengambil barang
誤投入|ごとうにゅう|kesalahan memasukkan bahan
誤配合|ごはいごう|kesalahan formulasi
アレルゲン|アレルゲン|zat pemicu alergi
アレルギー物質|アレルギーぶっしつ|zat alergen
乳成分|にゅうせいぶん|komponen susu
小麦|こむぎ|gandum
卵|たまご|telur
落花生|らっかせい|kacang tanah
くるみ|くるみ|kacang walnut
そば|そば|buckwheat atau soba
えび|えび|udang
かに|かに|kepiting
大豆|だいず|kedelai
ごま|ごま|wijen
魚介類|ぎょかいるい|ikan dan hasil laut
甲殻類|こうかくるい|krustasea
貝類|かいるい|kerang-kerangan
乳製品|にゅうせいひん|produk susu
畜産物|ちくさんぶつ|produk peternakan
農産物|のうさんぶつ|hasil pertanian
水産物|すいさんぶつ|hasil perikanan
加工食品|かこうしょくひん|pangan olahan
生鮮食品|せいせんしょくひん|pangan segar
冷凍食品|れいとうしょくひん|makanan beku
調理済み食品|ちょうりずみしょくひん|makanan yang telah dimasak
惣菜|そうざい|lauk siap santap
弁当|べんとう|bekal makanan
麺類|めんるい|produk mi
食肉|しょくにく|daging untuk konsumsi
鶏肉|とりにく|daging ayam
豚肉|ぶたにく|daging babi
牛肉|ぎゅうにく|daging sapi
ひき肉|ひきにく|daging cincang
魚肉|ぎょにく|daging ikan
原料肉|げんりょうにく|daging bahan baku
内臓|ないぞう|organ dalam
骨|ほね|tulang
皮|かわ|kulit
脂身|あぶらみ|bagian berlemak
赤身|あかみ|daging tanpa banyak lemak
脂質|ししつ|lemak atau lipid
たんぱく質|たんぱくしつ|protein
炭水化物|たんすいかぶつ|karbohidrat
食物繊維|しょくもつせんい|serat pangan
熱量|ねつりょう|nilai energi atau jumlah kalor
塩分|えんぶん|kadar garam
食塩相当量|しょくえんそうとうりょう|jumlah garam ekuivalen
原材料名|げんざいりょうめい|nama bahan baku
原産地|げんさんち|daerah asal produk
原産国|げんさんこく|negara asal
原料原産地|げんりょうげんさんち|daerah asal bahan baku
製造者|せいぞうしゃ|produsen
販売者|はんばいしゃ|penjual
製造所|せいぞうしょ|tempat produksi
製造所固有記号|せいぞうしょこゆうきごう|kode identifikasi tempat produksi
一括表示|いっかつひょうじ|informasi label yang disajikan bersama
表示内容|ひょうじないよう|isi label
ラベル|ラベル|label
貼付|ちょうふ|penempelan
貼り付け|はりつけ|penempelan
印字|いんじ|pencetakan karakter
印刷|いんさつ|pencetakan
印刷ミス|いんさつミス|kesalahan cetak
日付|ひづけ|tanggal
日付印字|ひづけいんじ|pencetakan tanggal
バーコード|バーコード|kode batang
二次元コード|にじげんコード|kode dua dimensi
品名|ひんめい|nama barang
品番|ひんばん|kode barang
品種|ひんしゅ|jenis produk
商品名|しょうひんめい|nama produk jual
商品規格|しょうひんきかく|spesifikasi produk
納品|のうひん|penyerahan barang
返品|へんぴん|pengembalian barang
返却|へんきゃく|pengembalian
返送|へんそう|pengiriman kembali
廃棄|はいき|pembuangan
保留|ほりゅう|penahanan sementara
保管|ほかん|penyimpanan
隔離|かくり|pemisahan atau isolasi
仕入れ|しいれ|pengadaan atau pembelian barang
入荷|にゅうか|barang masuk
出荷|しゅっか|pengiriman produk
入庫|にゅうこ|masuk gudang
出庫|しゅっこ|keluar gudang
搬入|はんにゅう|membawa barang masuk
搬出|はんしゅつ|membawa barang keluar
搬送|はんそう|pemindahan atau pengangkutan
運搬|うんぱん|pengangkutan
積載|せきさい|pemuatan
荷物|にもつ|barang atau bagasi
荷姿|にすがた|bentuk atau kondisi kemasan muatan
荷台|にだい|bak atau tempat muatan
台車|だいしゃ|troli pengangkut
パレット|パレット|palet
コンテナ|コンテナ|kontainer atau peti
番重|ばんじゅう|wadah baki yang dapat ditumpuk
保冷箱|ほれいばこ|kotak penjaga suhu dingin
保冷剤|ほれいざい|bahan penjaga suhu dingin
緩衝材|かんしょうざい|bahan bantalan pelindung
段ボール|だんボール|kardus bergelombang
梱包|こんぽう|pengepakan barang untuk pengiriman
梱包材|こんぽうざい|bahan pengepakan
包装|ほうそう|pengemasan
個包装|こほうそう|kemasan satuan
外装|がいそう|kemasan luar
内装|ないそう|kemasan dalam atau interior
包装機|ほうそうき|mesin pengemas
充填機|じゅうてんき|mesin pengisian
封かん機|ふうかんき|mesin penyegel
シーラー|シーラー|alat penyegel
ラベラー|ラベラー|mesin pelabelan
コンベヤー|コンベヤー|konveyor
ベルトコンベヤー|ベルトコンベヤー|konveyor sabuk
ベルト|ベルト|sabuk
ローラー|ローラー|rol
ホッパー|ホッパー|corong penampung bahan mesin
ノズル|ノズル|nosel
バルブ|バルブ|katup
配管|はいかん|pipa instalasi
継手|つぎて|sambungan pipa
ポンプ|ポンプ|pompa
圧力計|あつりょくけい|pengukur tekanan
流量計|りゅうりょうけい|pengukur laju aliran
秤|はかり|timbangan
電子秤|でんしばかり|timbangan elektronik
調理器具|ちょうりきぐ|peralatan memasak
包丁|ほうちょう|pisau dapur
まな板|まないた|talenan
ざる|ざる|saringan berbentuk keranjang
ふるい|ふるい|ayakan
ボウル|ボウル|mangkuk pencampur
計量カップ|けいりょうカップ|gelas ukur
計量スプーン|けいりょうスプーン|sendok ukur
攪拌機|かくはんき|mesin pengaduk
ミキサー|ミキサー|mesin pencampur
スライサー|スライサー|mesin pengiris
カッター|カッター|alat pemotong
フライヤー|フライヤー|alat penggoreng
蒸し器|むしき|alat pengukus
炊飯器|すいはんき|penanak nasi
オーブン|オーブン|oven
釜|かま|ketel atau bejana untuk memasak
鍋|なべ|panci
金型|かながた|cetakan logam
型枠|かたわく|kerangka cetakan
刃|は|mata pisau
刃物|はもの|alat berbilah tajam
替刃|かえば|mata pisau pengganti
分解|ぶんかい|pembongkaran
組立|くみたて|perakitan
組み立て|くみたて|perakitan
取付け|とりつけ|pemasangan
取り外し|とりはずし|pelepasan
交換|こうかん|pertukaran atau penggantian
部品|ぶひん|komponen
予備品|よびひん|komponen cadangan
消耗品|しょうもうひん|barang habis pakai
機械設備|きかいせつび|peralatan mesin
設備|せつび|fasilitas atau peralatan
機器|きき|perangkat
工具|こうぐ|perkakas
ねじ|ねじ|sekrup
ボルト|ボルト|baut
ナット|ナット|mur
軸|じく|poros atau sumbu
軸受|じくうけ|bantalan poros
歯車|はぐるま|roda gigi
モーター|モーター|motor
電源|でんげん|sumber listrik
電圧|でんあつ|tegangan listrik
電流|でんりゅう|arus listrik
電力|でんりょく|daya listrik
接地|せっち|pembumian listrik
配線|はいせん|pengkabelan
制御盤|せいぎょばん|panel kontrol
操作盤|そうさばん|panel pengoperasian
切替スイッチ|きりかえスイッチ|sakelar pengalih
起動|きどう|pengaktifan awal
停止|ていし|penghentian
運転|うんてん|pengoperasian
稼働|かどう|beroperasi
運転中|うんてんちゅう|sedang beroperasi
停止中|ていしちゅう|sedang berhenti
空運転|からうんてん|operasi mesin tanpa beban
試運転|しうんてん|uji coba operasi
自動運転|じどううんてん|pengoperasian otomatis
手動運転|しゅどううんてん|pengoperasian manual
自動化|じどうか|otomatisasi
手動|しゅどう|manual
異常|いじょう|ketidaknormalan
正常|せいじょう|normal
故障|こしょう|kerusakan atau gangguan mesin
不具合|ふぐあい|gangguan atau cacat fungsi
復旧|ふっきゅう|pemulihan operasi
修理|しゅうり|perbaikan
点検|てんけん|pemeriksaan
整備|せいび|pemeliharaan atau penataan
保全|ほぜん|pemeliharaan
保守|ほしゅ|perawatan
潤滑|じゅんかつ|pelumasan
摩擦|まさつ|gesekan
振動|しんどう|getaran
過熱|かねつ|panas berlebih
圧力|あつりょく|tekanan
負荷|ふか|beban
過負荷|かふか|beban berlebih
詰まり|つまり|sumbatan
目詰まり|めづまり|tersumbat pada lubang atau filter
液漏れ|えきもれ|kebocoran cairan
油漏れ|あぶらもれ|kebocoran minyak
錆|さび|karat
腐食|ふしょく|korosi
亀裂|きれつ|retakan
変色箇所|へんしょくかしょ|bagian yang berubah warna
点検箇所|てんけんかしょ|bagian atau lokasi pemeriksaan
異常箇所|いじょうかしょ|bagian yang tidak normal
警報|けいほう|alarm peringatan
警報音|けいほうおん|bunyi alarm
表示灯|ひょうじとう|lampu indikator
警告灯|けいこくとう|lampu peringatan
センサー|センサー|sensor
誤差|ごさ|selisih atau galat
精度|せいど|akurasi atau ketelitian
校正|こうせい|kalibrasi
調整|ちょうせい|penyesuaian
設定値|せっていち|nilai pengaturan
実測値|じっそくち|nilai yang benar-benar terukur
設定温度|せっていおんど|suhu yang ditetapkan
作業条件|さぎょうじょうけん|kondisi pekerjaan
加工条件|かこうじょうけん|kondisi pengolahan
加工|かこう|pengolahan
加工品|かこうひん|produk olahan
工程|こうてい|tahapan proses
前工程|まえこうてい|proses sebelumnya
後工程|あとこうてい|proses berikutnya
工程間|こうていかん|antara proses
原材料|げんざいりょう|bahan baku
原料|げんりょう|bahan baku
副原料|ふくげんりょう|bahan tambahan dalam formulasi
原料調達|げんりょうちょうたつ|pengadaan bahan baku
配合|はいごう|formulasi atau pencampuran
配合表|はいごうひょう|tabel formulasi
配合量|はいごうりょう|jumlah bahan dalam formulasi
投入|とうにゅう|memasukkan bahan
混合|こんごう|pencampuran
攪拌|かくはん|pengadukan
混ぜ合わせ|まぜあわせ|pencampuran
切断|せつだん|pemotongan
切削|せっさく|pemotongan bahan dengan alat pemotong
細断|さいだん|pemotongan menjadi bagian kecil
破砕|はさい|penghancuran menjadi pecahan
すり潰し|すりつぶし|penghalusan dengan menumbuk atau menggiling
選別|せんべつ|penyortiran
分級|ぶんきゅう|pengelompokan menurut ukuran partikel
計量|けいりょう|penimbangan atau pengukuran
秤量|ひょうりょう|penimbangan massa
小分け|こわけ|membagi menjadi porsi kecil
分注|ぶんちゅう|pembagian cairan ke beberapa wadah
充填|じゅうてん|pengisian
充塡|じゅうてん|pengisian
注入|ちゅうにゅう|penginjeksian atau pemasukan cairan
濾過|ろか|penyaringan
ろ過|ろか|penyaringan
圧搾|あっさく|pemerasan dengan tekanan
脱気|だっき|penghilangan udara
抽出|ちゅうしゅつ|ekstraksi
濃縮|のうしゅく|pemekatan
希釈|きしゃく|pengenceran
溶解|ようかい|pelarutan
分離|ぶんり|pemisahan
遠心分離|えんしんぶんり|pemisahan sentrifugal
精製|せいせい|pemurnian
浸漬|しんせき|perendaman
漬け込み|つけこみ|perendaman dalam bumbu atau larutan
味付け|あじつけ|pemberian rasa
調味|ちょうみ|pemberian bumbu
調味料|ちょうみりょう|bumbu
食塩|しょくえん|garam dapur
砂糖|さとう|gula
醤油|しょうゆ|kecap asin Jepang
味噌|みそ|pasta kedelai fermentasi
酢|す|cuka
みりん|みりん|bumbu manis Jepang
小麦粉|こむぎこ|tepung gandum
片栗粉|かたくりこ|tepung pati kentang
でん粉|でんぷん|pati
米粉|こめこ|tepung beras
パン粉|パンこ|tepung roti
生地|きじ|adonan atau kain
衣|ころも|lapisan adonan makanan
具材|ぐざい|bahan isian
トッピング|トッピング|bahan pelengkap di atas
仕上げ|しあげ|penyelesaian akhir
盛付け|もりつけ|penataan makanan
盛り付け|もりつけ|penataan makanan
焼成|しょうせい|pemanggangan
蒸し|むし|pengukusan
揚げ|あげ|penggorengan
煮込み|にこみ|pemasakan dengan merebus lama
炒め|いため|penumisan
煮物|にもの|masakan rebus berbumbu
揚げ物|あげもの|makanan goreng
焼き物|やきもの|makanan panggang
蒸し物|むしもの|makanan kukus
惣菜製造|そうざいせいぞう|produksi lauk siap santap
製パン|せいパン|pembuatan roti
製麺|せいめん|pembuatan mi
製菓|せいか|pembuatan kue atau makanan manis
豆腐|とうふ|tahu
納豆|なっとう|kedelai fermentasi natto
牛乳|ぎゅうにゅう|susu sapi
生乳|せいにゅう|susu mentah
粉乳|ふんにゅう|susu bubuk
食用油|しょくようあぶら|minyak goreng atau minyak pangan
油脂|ゆし|minyak dan lemak
揚げ油|あげあぶら|minyak penggorengan
油温|ゆおん|suhu minyak
酸価|さんか|angka asam pada lemak atau minyak
過酸化物価|かさんかぶつか|angka peroksida
色調|しきちょう|nuansa warna
外観|がいかん|tampilan luar
食感|しょっかん|tekstur saat dimakan
風味|ふうみ|cita rasa dan aroma
香り|かおり|aroma
硬さ|かたさ|kekerasan
粘度|ねんど|viskositas atau kekentalan
粘り|ねばり|kelengketan atau kekenyalan
弾力|だんりょく|elastisitas
柔らかさ|やわらかさ|kelembutan
大きさ|おおきさ|ukuran
寸法|すんぽう|dimensi
厚さ|あつさ|ketebalan
幅|はば|lebar
高さ|たかさ|tinggi
長さ|ながさ|panjang
直径|ちょっけい|diameter
半径|はんけい|jari-jari
面積|めんせき|luas
体積|たいせき|volume
容積|ようせき|kapasitas volume
質量|しつりょう|massa
重量|じゅうりょう|berat
個数|こすう|jumlah unit
数量|すうりょう|kuantitas
容量|ようりょう|kapasitas
濃度|のうど|konsentrasi
密度|みつど|kerapatan atau massa jenis
割合|わりあい|proporsi
比率|ひりつ|rasio
百分率|ひゃくぶんりつ|persentase
分数|ぶんすう|pecahan
小数|しょうすう|desimal
整数|せいすう|bilangan bulat
端数|はすう|pecahan atau sisa angka
桁|けた|digit atau tempat bilangan
四捨五入|ししゃごにゅう|pembulatan ke nilai terdekat
切り上げ|きりあげ|pembulatan ke atas
切り捨て|きりすて|pembulatan ke bawah
有効数字|ゆうこうすうじ|angka signifikan
合計|ごうけい|jumlah total
小計|しょうけい|subtotal
総計|そうけい|jumlah keseluruhan
累計|るいけい|total kumulatif
平均|へいきん|rata-rata
平均値|へいきんち|nilai rata-rata
最大値|さいだいち|nilai maksimum
最小値|さいしょうち|nilai minimum
範囲|はんい|rentang
差|さ|selisih
差分|さぶん|perbedaan atau perubahan
偏差|へんさ|deviasi
分散|ぶんさん|varians atau penyebaran
標準偏差|ひょうじゅんへんさ|simpangan baku
平方根|へいほうこん|akar kuadrat
二乗|にじょう|pangkat dua
計算式|けいさんしき|rumus perhitungan
公式|こうしき|rumus
分子|ぶんし|pembilang atau molekul
分母|ぶんぼ|penyebut
足し算|たしざん|penjumlahan
引き算|ひきざん|pengurangan
掛け算|かけざん|perkalian
割り算|わりざん|pembagian
比例|ひれい|proporsional
反比例|はんぴれい|berbanding terbalik
倍|ばい|kali lipat
半分|はんぶん|setengah
増減|ぞうげん|kenaikan dan penurunan
差額|さがく|selisih nominal
端数処理|はすうしょり|penanganan pecahan angka
算定|さんてい|penetapan melalui perhitungan
概算|がいさん|perkiraan perhitungan
見積り|みつもり|estimasi
集計|しゅうけい|rekapitulasi
集計表|しゅうけいひょう|tabel rekap
データ|データ|data
数値|すうち|nilai numerik
実績|じっせき|hasil aktual
実績値|じっせきち|nilai realisasi
目標値|もくひょうち|nilai target
達成率|たっせいりつ|persentase pencapaian
減少|げんしょう|penurunan
増加|ぞうか|peningkatan
横ばい|よこばい|tren mendatar
推移|すいい|perubahan sepanjang waktu
急増|きゅうぞう|kenaikan tajam
急減|きゅうげん|penurunan tajam
変動|へんどう|fluktuasi
変化率|へんかりつ|laju perubahan
グラフ|グラフ|grafik
表|ひょう|tabel
図|ず|gambar atau diagram
図表|ずひょう|gambar dan tabel
図面|ずめん|gambar teknis
階級|かいきゅう|kelas data atau tingkatan
頻度|ひんど|frekuensi
件数|けんすう|jumlah kasus
件|けん|satuan penghitungan kasus
個|こ|satuan penghitungan benda kecil
枚|まい|satuan lembar
本|ほん|satuan benda panjang
台|だい|satuan mesin atau kendaraan
袋|ふくろ|kantong
箱|はこ|kotak
人員|じんいん|jumlah tenaga kerja
人数|にんずう|jumlah orang
延べ人数|のべにんずう|jumlah orang kumulatif
人時|にんじ|jam-orang
人日|にんにち|hari-orang
人時生産性|にんじせいさんせい|produktivitas per jam-orang
作業時間|さぎょうじかん|waktu pengerjaan
生産時間|せいさんじかん|waktu produksi
標準時間|ひょうじゅんじかん|waktu standar
サイクルタイム|サイクルタイム|durasi satu siklus proses
タクトタイム|タクトタイム|waktu produksi per unit berdasarkan kebutuhan
リードタイム|リードタイム|waktu dari awal hingga penyelesaian
ボトルネック|ボトルネック|hambatan yang membatasi kapasitas proses
ラインバランス|ラインバランス|keseimbangan beban lini
作業負荷|さぎょうふか|beban kerja
能力|のうりょく|kemampuan atau kapasitas
処理能力|しょりのうりょく|kapasitas pemrosesan
生産量|せいさんりょう|jumlah produksi
生産数|せいさんすう|jumlah unit produksi
生産性|せいさんせい|produktivitas
生産効率|せいさんこうりつ|efisiensi produksi
稼働日|かどうび|hari operasi
操業|そうぎょう|operasi pabrik
操業時間|そうぎょうじかん|waktu operasi pabrik
操業停止|そうぎょうていし|penghentian operasi pabrik
休止|きゅうし|penghentian sementara
中断|ちゅうだん|interupsi atau jeda
再開|さいかい|melanjutkan kembali
中止|ちゅうし|pembatalan atau penghentian
開始|かいし|permulaan
終了|しゅうりょう|penyelesaian atau akhir
完了|かんりょう|selesai
未完了|みかんりょう|belum selesai
完了予定|かんりょうよてい|rencana waktu selesai
開始時刻|かいしじこく|waktu mulai
終了時刻|しゅうりょうじこく|waktu selesai
経過時間|けいかじかん|waktu yang telah berlalu
残り時間|のこりじかん|sisa waktu
休憩|きゅうけい|istirahat
休業|きゅうぎょう|penghentian kerja atau usaha sementara
早朝|そうちょう|pagi buta
午前|ごぜん|sebelum tengah hari
午後|ごご|setelah tengah hari
正午|しょうご|tengah hari
深夜|しんや|larut malam
翌日|よくじつ|hari berikutnya
前日|ぜんじつ|hari sebelumnya
当日|とうじつ|hari tersebut
前月|ぜんげつ|bulan sebelumnya
翌月|よくげつ|bulan berikutnya
年間|ねんかん|selama satu tahun
月間|げっかん|selama satu bulan
週間|しゅうかん|selama satu minggu
日間|にちかん|selama sejumlah hari
毎時|まいじ|setiap jam
毎分|まいふん|setiap menit
毎秒|まいびょう|setiap detik
時給|じきゅう|upah per jam
日給|にっきゅう|upah per hari
月給|げっきゅう|gaji bulanan
賃金|ちんぎん|upah
基本給|きほんきゅう|gaji pokok
手当|てあて|tunjangan
残業代|ざんぎょうだい|upah lembur
深夜手当|しんやてあて|tunjangan kerja larut malam
賞与|しょうよ|bonus
昇給|しょうきゅう|kenaikan gaji
減給|げんきゅう|pengurangan gaji
人件費|じんけんひ|biaya tenaga kerja
経費|けいひ|biaya operasional
原価|げんか|biaya pokok
単価|たんか|harga per unit
販売価格|はんばいかかく|harga jual
仕入価格|しいれかかく|harga pembelian
利益|りえき|laba
粗利益|あらりえき|laba kotor
粗利|あらり|laba kotor
売上|うりあげ|penjualan
売上原価|うりあげげんか|harga pokok penjualan
支出|ししゅつ|pengeluaran
収入|しゅうにゅう|pemasukan
収益|しゅうえき|pendapatan atau laba
損失|そんしつ|kerugian
予算|よさん|anggaran
予算超過|よさんちょうか|melebihi anggaran
黒字|くろじ|laba atau surplus
赤字|あかじ|rugi atau defisit
節約|せつやく|penghematan
削減|さくげん|pengurangan
コスト|コスト|biaya
コスト削減|コストさくげん|pengurangan biaya
費用|ひよう|biaya
投資|とうし|investasi
設備投資|せつびとうし|investasi peralatan
償却|しょうきゃく|amortisasi atau penyusutan
減価償却|げんかしょうきゃく|penyusutan aset
安全|あんぜん|keselamatan atau aman
危険|きけん|bahaya atau berbahaya
危害|きがい|bahaya yang merugikan
災害|さいがい|bencana atau kecelakaan
労働災害|ろうどうさいがい|kecelakaan atau penyakit akibat kerja
労災|ろうさい|kecelakaan atau penyakit akibat kerja
事故|じこ|kecelakaan
事例|じれい|contoh kasus
発生|はっせい|kemunculan atau terjadinya
発生率|はっせいりつ|tingkat kejadian
被災者|ひさいしゃ|orang yang terdampak kecelakaan atau bencana
負傷者|ふしょうしゃ|orang yang terluka
負傷|ふしょう|cedera
怪我|けが|cedera atau luka
打撲|だぼく|memar akibat benturan
骨折|こっせつ|patah tulang
捻挫|ねんざ|keseleo
火傷|やけど|luka bakar
凍傷|とうしょう|cedera akibat pembekuan
感電|かんでん|tersengat listrik
転倒|てんとう|terjatuh
墜落|ついらく|jatuh dari ketinggian
転落|てんらく|jatuh ke tempat lebih rendah
衝突|しょうとつ|tabrakan atau benturan
接触|せっしょく|kontak atau bersentuhan
挟まれる|はさまれる|terjepit
巻き込まれる|まきこまれる|terseret atau terbelit
切れ|きれ|putus atau bagian terpotong
飛来|ひらい|benda terbang datang
落下|らっか|jatuh ke bawah
倒壊|とうかい|runtuh
崩落|ほうらく|runtuh atau longsor
崩れ|くずれ|keruntuhan atau tatanan berantakan
重量物|じゅうりょうぶつ|barang berat
重量制限|じゅうりょうせいげん|batas berat
無理な姿勢|むりなしせい|postur yang memaksakan tubuh
中腰|ちゅうごし|posisi setengah membungkuk
前かがみ|まえかがみ|posisi membungkuk ke depan
姿勢|しせい|postur atau sikap
反復作業|はんぷくさぎょう|pekerjaan berulang
筋肉|きんにく|otot
腰痛|ようつう|nyeri pinggang
疲労|ひろう|kelelahan
疲労蓄積|ひろうちくせき|akumulasi kelelahan
過労|かろう|kelelahan karena kerja berlebihan
睡眠不足|すいみんぶそく|kurang tidur
集中力|しゅうちゅうりょく|daya konsentrasi
注意力|ちゅういりょく|kemampuan memperhatikan
不注意|ふちゅうい|kurang perhatian
注意不足|ちゅういぶそく|kurang kehati-hatian
思い込み|おもいこみ|asumsi yang telanjur diyakini
慣れ|なれ|terbiasa
油断|ゆだん|kelengahan
手抜き|てぬき|mengabaikan langkah kerja
近道行動|ちかみちこうどう|mengambil jalan pintas saat bekerja
不安全行動|ふあんぜんこうどう|tindakan tidak aman
不安全状態|ふあんぜんじょうたい|kondisi tidak aman
危険箇所|きけんかしょ|lokasi berbahaya
危険区域|きけんくいき|zona berbahaya
危険表示|きけんひょうじ|tanda bahaya
警告|けいこく|peringatan
警戒|けいかい|kewaspadaan
注意喚起|ちゅういかんき|mengingatkan agar waspada
注意事項|ちゅういじこう|hal yang perlu diperhatikan
禁止事項|きんしじこう|hal yang dilarang
防止|ぼうし|pencegahan
予防|よぼう|pencegahan
予知|よち|antisipasi kejadian
リスク|リスク|risiko
ハザード|ハザード|sumber potensi bahaya
リスクアセスメント|リスクアセスメント|penilaian risiko
リスク評価|リスクひょうか|evaluasi risiko
リスク管理|リスクかんり|pengelolaan risiko
危険度|きけんど|tingkat bahaya
発生頻度|はっせいひんど|frekuensi kejadian
重大性|じゅうだいせい|tingkat keseriusan
安全性|あんぜんせい|tingkat keamanan
残留リスク|ざんりゅうリスク|risiko yang masih tersisa
作業許可|さぎょうきょか|izin melakukan pekerjaan
立ち入り|たちいり|masuk ke area
立入制限|たちいりせいげん|pembatasan akses masuk
立入禁止区域|たちいりきんしくいき|area terlarang
通路|つうろ|jalur jalan
歩行者|ほこうしゃ|pejalan kaki
歩行者通路|ほこうしゃつうろ|jalur pejalan kaki
作業区域|さぎょうくいき|area pekerjaan
非常口|ひじょうぐち|pintu darurat
避難経路|ひなんけいろ|jalur evakuasi
非常ベル|ひじょうベル|bel darurat
火災|かさい|kebakaran
消火器|しょうかき|alat pemadam kebakaran
消火設備|しょうかせつび|peralatan pemadaman
煙|けむり|asap
発火|はっか|timbul api
引火|いんか|tersulut api
可燃性|かねんせい|mudah terbakar
不燃性|ふねんせい|tidak mudah terbakar
爆発|ばくはつ|ledakan
火気厳禁|かきげんきん|dilarang keras menggunakan api
酸素欠乏|さんそけつぼう|kekurangan oksigen
有害物質|ゆうがいぶっしつ|zat berbahaya
化学物質|かがくぶっしつ|bahan kimia
薬品|やくひん|bahan kimia atau obat
薬液|やくえき|larutan bahan kimia
安全データシート|あんぜんデータシート|lembar data keselamatan bahan (SDS)
SDS|エスディーエス|lembar data keselamatan
保護具|ほごぐ|alat pelindung diri
保護帽|ほごぼう|helm keselamatan
ヘルメット|ヘルメット|helm
保護衣|ほごい|pakaian pelindung
防護服|ぼうごふく|baju pelindung
防護具|ぼうごぐ|perlengkapan perlindungan
フェイスシールド|フェイスシールド|pelindung wajah
防寒着|ぼうかんぎ|pakaian pelindung dingin
安全帯|あんぜんたい|sabuk pengaman kerja di ketinggian
騒音|そうおん|kebisingan
振動障害|しんどうしょうがい|gangguan akibat getaran
猛暑|もうしょ|cuaca sangat panas
暑さ|あつさ|panas
寒さ|さむさ|dingin
熱中症|ねっちゅうしょう|gangguan kesehatan akibat panas
水分補給|すいぶんほきゅう|penggantian cairan tubuh
WBGT|ダブリュービージーティー|indeks tekanan panas lingkungan
休養|きゅうよう|istirahat pemulihan
救急|きゅうきゅう|kedaruratan medis
救急箱|きゅうきゅうばこ|kotak P3K
救急車|きゅうきゅうしゃ|ambulans
緊急|きんきゅう|darurat
緊急停止|きんきゅうていし|penghentian darurat
非常停止|ひじょうていし|penghentian darurat
通報|つうほう|pelaporan kepada pihak berwenang
避難|ひなん|evakuasi
点呼|てんこ|absen atau konfirmasi jumlah orang
安否確認|あんぴかくにん|memastikan keselamatan seseorang
労働安全衛生法|ろうどうあんぜんえいせいほう|undang-undang keselamatan dan kesehatan kerja
労働基準法|ろうどうきじゅんほう|undang-undang standar ketenagakerjaan
労働基準監督署|ろうどうきじゅんかんとくしょ|kantor pengawas standar ketenagakerjaan
安全管理者|あんぜんかんりしゃ|penanggung jawab keselamatan kerja
安全衛生推進者|あんぜんえいせいすいしんしゃ|petugas promosi keselamatan dan kesehatan kerja
職長|しょくちょう|kepala pengawas kelompok kerja
職長教育|しょくちょうきょういく|pelatihan pengawas lini
作業主任者|さぎょうしゅにんしゃ|pengawas pekerjaan yang ditunjuk
労働者|ろうどうしゃ|pekerja
使用者|しようしゃ|pengguna atau pemberi kerja sesuai konteks
事業者|じぎょうしゃ|pelaku usaha
事業主|じぎょうぬし|pemilik usaha
事業場|じぎょうじょう|tempat usaha
雇用主|こようぬし|pemberi kerja
従業員|じゅうぎょういん|karyawan
社員|しゃいん|pegawai perusahaan
正社員|せいしゃいん|pegawai tetap
契約社員|けいやくしゃいん|pegawai kontrak
派遣社員|はけんしゃいん|pegawai dari perusahaan penyalur
パート|パート|pekerja paruh waktu
アルバイト|アルバイト|pekerja paruh waktu
外国人労働者|がいこくじんろうどうしゃ|pekerja asing
特定技能|とくていぎのう|specified skilled worker; keterampilan khusus
技能実習|ぎのうじっしゅう|pelatihan teknis kerja
監理|かんり|pengawasan atau pengelolaan
指揮|しき|komando atau pengarahan
指揮命令|しきめいれい|perintah dan arahan kerja
監督|かんとく|pengawasan
指示|しじ|instruksi
命令|めいれい|perintah
指導|しどう|bimbingan
教育|きょういく|pendidikan
訓練|くんれん|pelatihan
研修|けんしゅう|pelatihan atau pembekalan
実習|じっしゅう|praktik pelatihan
講習|こうしゅう|kursus atau pelatihan
受講|じゅこう|mengikuti pelatihan
講師|こうし|instruktur
教育計画|きょういくけいかく|rencana pelatihan
教育記録|きょういくきろく|catatan pendidikan atau pelatihan
資格|しかく|kualifikasi
技能|ぎのう|keterampilan
技術|ぎじゅつ|teknik atau teknologi
知識|ちしき|pengetahuan
経験|けいけん|pengalaman
実務経験|じつむけいけん|pengalaman kerja praktis
初心者|しょしんしゃ|pemula
新人|しんじん|karyawan baru
上司|じょうし|atasan
部下|ぶか|bawahan
同僚|どうりょう|rekan kerja
先輩|せんぱい|senior
後輩|こうはい|junior
主任|しゅにん|kepala unit atau penanggung jawab
係長|かかりちょう|kepala seksi
課長|かちょう|kepala bagian
部長|ぶちょう|kepala departemen
工場長|こうじょうちょう|kepala pabrik
責任者|せきにんしゃ|penanggung jawab
担当者|たんとうしゃ|petugas yang bertanggung jawab
担当|たんとう|tanggung jawab atas tugas
担当業務|たんとうぎょうむ|tugas yang ditangani
組織|そしき|organisasi
組織図|そしきず|bagan organisasi
部署|ぶしょ|bagian atau departemen
部門|ぶもん|divisi
全員|ぜんいん|semua orang
チーム|チーム|tim
協力|きょうりょく|kerja sama
連携|れんけい|koordinasi atau kerja sama
協議|きょうぎ|diskusi bersama
打ち合わせ|うちあわせ|rapat koordinasi
会議|かいぎ|rapat
朝礼|ちょうれい|apel atau pengarahan pagi
終礼|しゅうれい|pengarahan akhir kerja
申し合わせ|もうしあわせ|kesepakatan bersama
合意|ごうい|kesepakatan
意見|いけん|pendapat
意見交換|いけんこうかん|pertukaran pendapat
提案|ていあん|usulan
要望|ようぼう|permintaan atau harapan
要請|ようせい|permintaan resmi
依頼|いらい|permintaan bantuan atau pekerjaan
要領|ようりょう|pokok cara atau prosedur
連絡事項|れんらくじこう|hal yang perlu disampaikan
指示事項|しじじこう|butir instruksi
議事録|ぎじろく|notulen rapat
報告書|ほうこくしょ|laporan tertulis
日報|にっぽう|laporan harian
週報|しゅうほう|laporan mingguan
月報|げっぽう|laporan bulanan
作業日報|さぎょうにっぽう|laporan kerja harian
記録|きろく|catatan
記載|きさい|pencantuman tertulis
記入|きにゅう|pengisian formulir
転記|てんき|menyalin data ke catatan lain
入力|にゅうりょく|masukan atau input
署名|しょめい|tanda tangan
捺印|なついん|pembubuhan stempel
電子化|でんしか|digitalisasi
保管期限|ほかんきげん|batas masa penyimpanan
保存|ほぞん|penyimpanan
廃止|はいし|penghapusan atau penghentian aturan
制定|せいてい|penetapan aturan
改訂|かいてい|revisi dokumen
改訂履歴|かいていりれき|riwayat revisi
新版|しんばん|edisi baru
旧版|きゅうばん|edisi lama
記録漏れ|きろくもれ|catatan terlewat
記入漏れ|きにゅうもれ|kolom yang tidak terisi
記入ミス|きにゅうミス|kesalahan pengisian
改ざん|かいざん|manipulasi atau pemalsuan
訂正|ていせい|koreksi
修正|しゅうせい|perbaikan
訂正印|ていせいいん|stempel koreksi
証拠|しょうこ|bukti
証明|しょうめい|pembuktian atau sertifikat
確認|かくにん|konfirmasi atau pemeriksaan
照合|しょうごう|pencocokan
照会|しょうかい|permintaan informasi
検討|けんとう|pertimbangan atau kajian
検証|けんしょう|verifikasi
妥当性|だとうせい|validitas atau kelayakan
評価|ひょうか|evaluasi
判定|はんてい|penentuan hasil
判断|はんだん|penilaian atau keputusan
決定|けってい|keputusan
決裁|けっさい|persetujuan resmi atasan
方針|ほうしん|kebijakan
目標|もくひょう|target
目的|もくてき|tujuan
計画|けいかく|rencana
立案|りつあん|penyusunan rencana
立て直し|たてなおし|penyusunan ulang atau pemulihan
実行|じっこう|pelaksanaan
実施|じっし|pelaksanaan
実践|じっせん|praktik nyata
効果|こうか|efek atau manfaat
成果|せいか|hasil pencapaian
結果|けっか|hasil
結論|けつろん|kesimpulan
課題|かだい|masalah atau tugas yang perlu diselesaikan
問題点|もんだいてん|poin permasalahan
問題解決|もんだいかいけつ|pemecahan masalah
原因|げんいん|penyebab
真因|しんいん|penyebab sebenarnya
対策|たいさく|tindakan penanggulangan
対処|たいしょ|penanganan
対応|たいおう|respons atau penanganan
処置|しょち|tindakan penanganan
処理|しょり|pemrosesan atau penanganan
是正|ぜせい|koreksi terhadap penyimpangan
改善|かいぜん|perbaikan
再発|さいはつ|terulang kembali
水平展開活動|すいへいてんかいかつどう|penerapan perbaikan ke bagian lain
なぜなぜ分析|なぜなぜぶんせき|analisis akar masalah dengan pertanyaan mengapa berulang
品質管理|ひんしつかんり|pengendalian mutu
品質|ひんしつ|mutu
良品|りょうひん|produk baik
不良品|ふりょうひん|produk cacat
欠陥|けっかん|cacat atau kekurangan
欠点|けってん|kelemahan atau cacat
規格品|きかくひん|produk sesuai spesifikasi
適合|てきごう|sesuai
不適合|ふてきごう|tidak sesuai
不良|ふりょう|cacat atau kondisi buruk
合格|ごうかく|lulus
不合格|ふごうかく|tidak lulus
合否|ごうひ|lulus atau tidak lulus
保証|ほしょう|jaminan
補償|ほしょう|kompensasi
保障|ほしょう|perlindungan atau jaminan hak
信頼性|しんらいせい|keandalan
耐久性|たいきゅうせい|ketahanan pemakaian
安定性|あんていせい|stabilitas
均一性|きんいつせい|keseragaman
再現性|さいげんせい|reprodusibilitas
測定|そくてい|pengukuran
検査|けんさ|inspeksi
検査員|けんさいん|petugas inspeksi
分析|ぶんせき|analisis
試験|しけん|pengujian atau ujian
試料|しりょう|sampel uji
試験片|しけんへん|potongan sampel uji
標本|ひょうほん|sampel atau spesimen
試供品|しきょうひん|produk contoh
サンプル|サンプル|sampel
サンプリング|サンプリング|pengambilan sampel
抜取|ぬきとり|pengambilan sebagian unit
目視|もくし|pengamatan visual
目視確認|もくしかくにん|konfirmasi visual
検量|けんりょう|pemeriksaan kuantitas
検査結果|けんさけっか|hasil inspeksi
検査基準|けんさきじゅん|standar inspeksi
管理基準|かんりきじゅん|standar pengendalian
品質基準|ひんしつきじゅん|standar mutu
品質検査|ひんしつけんさ|inspeksi mutu
工程内検査|こうていないけんさ|inspeksi dalam proses
最終検査|さいしゅうけんさ|inspeksi akhir
不良原因|ふりょうげんいん|penyebab kecacatan
不良率|ふりょうりつ|tingkat kecacatan
不良数|ふりょうすう|jumlah unit cacat
良品数|りょうひんすう|jumlah unit baik
廃棄数|はいきすう|jumlah unit dibuang
廃棄量|はいきりょう|kuantitas limbah
総生産数|そうせいさんすう|jumlah total unit produksi
工程不良|こうていふりょう|cacat yang timbul dalam proses
顧客|こきゃく|pelanggan
消費者|しょうひしゃ|konsumen
苦情|くじょう|keluhan
問い合わせ|といあわせ|pertanyaan atau permintaan informasi
返品理由|へんぴんりゆう|alasan pengembalian barang
満足度|まんぞくど|tingkat kepuasan
要求事項|ようきゅうじこう|persyaratan
仕様|しよう|spesifikasi
仕様書|しようしょ|dokumen spesifikasi
契約|けいやく|kontrak
契約書|けいやくしょ|dokumen kontrak
取引|とりひき|transaksi atau hubungan bisnis
取扱説明書|とりあつかいせつめいしょ|buku petunjuk penggunaan
説明書|せつめいしょ|petunjuk tertulis
作業手順|さぎょうてじゅん|urutan kerja
作業標準|さぎょうひょうじゅん|standar kerja
標準作業|ひょうじゅんさぎょう|pekerjaan sesuai metode standar
作業方法|さぎょうほうほう|metode kerja
作業内容|さぎょうないよう|isi pekerjaan
作業開始|さぎょうかいし|mulai bekerja
作業終了|さぎょうしゅうりょう|selesai bekerja
作業中|さぎょうちゅう|saat bekerja
準備|じゅんび|persiapan
片付け|かたづけ|pemberesan
後片付け|あとかたづけ|pemberesan setelah pekerjaan
休憩室|きゅうけいしつ|ruang istirahat
事務所|じむしょ|kantor
倉庫|そうこ|gudang
資材置場|しざいおきば|tempat penyimpanan material
製造室|せいぞうしつ|ruang produksi
作業場|さぎょうば|tempat kerja
職場|しょくば|tempat kerja
現場|げんば|lokasi kerja atau lapangan
工場|こうじょう|pabrik
ライン|ライン|lini produksi
生産ライン|せいさんライン|lini produksi
立ち上げ|たちあげ|memulai atau menyiapkan operasi
段取り|だんどり|persiapan dan pengaturan kerja
切替え|きりかえ|pergantian
切り替え|きりかえ|pergantian
順番|じゅんばん|urutan giliran
手順|てじゅん|prosedur
手順書|てじゅんしょ|dokumen prosedur
作業服|さぎょうふく|pakaian kerja
作業着|さぎょうぎ|baju kerja
着用|ちゃくよう|pemakaian pakaian atau perlengkapan
着替え|きがえ|berganti pakaian
脱衣|だつい|melepas pakaian
入室|にゅうしつ|masuk ruangan
退室|たいしつ|keluar ruangan
出勤|しゅっきん|masuk kerja
退勤|たいきん|pulang dari kerja
勤務|きんむ|bertugas atau bekerja
勤務時間|きんむじかん|jam kerja
出勤時間|しゅっきんじかん|waktu masuk kerja
退勤時間|たいきんじかん|waktu pulang kerja
シフト|シフト|giliran kerja
日勤|にっきん|shift siang
夜勤|やきん|shift malam
残業|ざんぎょう|lembur
休日|きゅうじつ|hari libur
公休|こうきゅう|libur terjadwal
休暇|きゅうか|cuti
有休|ゆうきゅう|cuti berbayar
欠員|けついん|kekurangan personel
代休|だいきゅう|hari libur pengganti
振替休日|ふりかえきゅうじつ|hari libur yang ditukar
勤怠|きんたい|kehadiran kerja
出席|しゅっせき|kehadiran
欠席|けっせき|ketidakhadiran
申し込み|もうしこみ|pendaftaran
締切|しめきり|tenggat
期限|きげん|batas waktu
納期|のうき|tenggat pengiriman
厳守|げんしゅ|kepatuhan ketat
遅延|ちえん|keterlambatan
延期|えんき|penundaan
前倒し|まえだおし|memajukan jadwal
後ろ倒し|うしろだおし|memundurkan jadwal
予定|よてい|rencana atau jadwal
日程|にってい|jadwal
日程表|にっていひょう|tabel jadwal
予定表|よていひょう|tabel rencana
進捗|しんちょく|kemajuan
遅れ|おくれ|keterlambatan
余力|よりょく|kapasitas cadangan
要員|よういん|personel yang diperlukan
増員|ぞういん|penambahan personel
減員|げんいん|pengurangan personel
募集|ぼしゅう|perekrutan
採用|さいよう|penerimaan kerja
退職|たいしょく|berhenti bekerja
離職|りしょく|meninggalkan pekerjaan
雇用|こよう|hubungan kerja
就職|しゅうしょく|mendapat pekerjaan
転職|てんしょく|berpindah pekerjaan
異動|いどう|mutasi penempatan
昇進|しょうしん|promosi jabatan
配置|はいち|penempatan
担当変更|たんとうへんこう|pergantian penanggung jawab
交代|こうたい|pergantian personel
交替|こうたい|bergantian
交代制|こうたいせい|sistem pergantian
分担|ぶんたん|pembagian tugas
分業|ぶんぎょう|pembagian pekerjaan
チームワーク|チームワーク|kerja sama tim
指導力|しどうりょく|kemampuan membimbing
統率力|とうそつりょく|kemampuan memimpin
リーダーシップ|リーダーシップ|kepemimpinan
コミュニケーション|コミュニケーション|komunikasi
モチベーション|モチベーション|motivasi
意欲|いよく|kemauan atau motivasi
自主|じしゅ|kemandirian atau inisiatif
主体性|しゅたいせい|sikap proaktif dan bertanggung jawab
責任|せきにん|tanggung jawab
権限|けんげん|wewenang
役割|やくわり|peran
任務|にんむ|tugas
義務教育|ぎむきょういく|pendidikan wajib
公平|こうへい|adil
公正|こうせい|adil dan tidak memihak
差別|さべつ|diskriminasi
偏見|へんけん|prasangka
尊重|そんちょう|penghormatan
信頼|しんらい|kepercayaan
信頼関係|しんらいかんけい|hubungan saling percaya
配慮|はいりょ|pertimbangan atau perhatian
配慮事項|はいりょじこう|hal-hal yang perlu dipertimbangkan
秘密|ひみつ|rahasia
機密情報|きみつじょうほう|informasi rahasia
個人情報|こじんじょうほう|informasi pribadi
漏えい|ろうえい|kebocoran informasi atau zat
守秘義務|しゅひぎむ|kewajiban menjaga kerahasiaan
ハラスメント|ハラスメント|pelecehan
パワーハラスメント|パワーハラスメント|pelecehan melalui penyalahgunaan kuasa
相談先|そうだんさき|pihak tempat berkonsultasi
相談者|そうだんしゃ|orang yang berkonsultasi
聞き取り|ききとり|penggalian keterangan atau pemahaman lisan
面接|めんせつ|wawancara
面接官|めんせつかん|pewawancara
意識|いしき|kesadaran
認識|にんしき|pemahaman atau pengenalan
理解|りかい|pemahaman
誤解|ごかい|kesalahpahaman
伝達|でんたつ|penyampaian informasi
連絡先|れんらくさき|kontak
伝言|でんごん|pesan titipan
引継ぎ|ひきつぎ|serah terima tugas
引き継ぎ|ひきつぎ|serah terima tugas
共有|きょうゆう|berbagi
周知|しゅうち|penyebaran informasi agar diketahui
徹底|てってい|pelaksanaan menyeluruh
協調|きょうちょう|koordinasi atau keselarasan
指示待ち|しじまち|menunggu instruksi
優先|ゆうせん|prioritas
優先度|ゆうせんど|tingkat prioritas
重要|じゅうよう|penting
重要度|じゅうようど|tingkat kepentingan
緊急度|きんきゅうど|tingkat kedaruratan
必要性|ひつようせい|kebutuhan atau keperluan
可能性|かのうせい|kemungkinan
可能|かのう|mungkin atau dapat dilakukan
不可能|ふかのう|tidak mungkin
適切|てきせつ|tepat
不適切|ふてきせつ|tidak tepat
適用|てきよう|penerapan
対象|たいしょう|sasaran atau objek
対象外|たいしょうがい|di luar sasaran
対象者|たいしょうしゃ|orang yang menjadi sasaran
主な|おもな|utama
主に|おもに|terutama
一般的|いっぱんてき|umum
具体的|ぐたいてき|konkret
抽象的|ちゅうしょうてき|abstrak
客観的|きゃっかんてき|objektif
主観的|しゅかんてき|subjektif
合理的|ごうりてき|rasional
効果的|こうかてき|efektif
効率的|こうりつてき|efisien
計画的|けいかくてき|terencana
積極的|せっきょくてき|proaktif
消極的|しょうきょくてき|pasif atau kurang proaktif
自主的|じしゅてき|atas inisiatif sendiri
定期的|ていきてき|berkala
継続的|けいぞくてき|berkelanjutan
一時的|いちじてき|sementara
恒久的|こうきゅうてき|permanen
抜本的|ばっぽんてき|mendasar atau menyeluruh
直接的|ちょくせつてき|langsung
間接的|かんせつてき|tidak langsung
相対的|そうたいてき|relatif
絶対的|ぜったいてき|mutlak
定量的|ていりょうてき|kuantitatif
定性的|ていせいてき|kualitatif
具体例|ぐたいれい|contoh konkret
実例|じつれい|contoh nyata
事実|じじつ|fakta
実際|じっさい|kenyataan
実際に|じっさいに|secara nyata
現状|げんじょう|kondisi saat ini
現象|げんしょう|fenomena
状況|じょうきょう|situasi
状態|じょうたい|keadaan
条件|じょうけん|syarat
前提|ぜんてい|asumsi dasar
仮定|かてい|asumsi
仮説|かせつ|hipotesis
判断材料|はんだんざいりょう|bahan pertimbangan keputusan
背景|はいけい|latar belakang
関連|かんれん|keterkaitan
関連性|かんれんせい|hubungan atau relevansi
因果関係|いんがかんけい|hubungan sebab akibat
影響|えいきょう|pengaruh atau dampak
効果測定|こうかそくてい|pengukuran efektivitas
比較対象|ひかくたいしょう|objek pembanding
相違点|そういてん|poin perbedaan
共通点|きょうつうてん|poin persamaan
特徴|とくちょう|ciri khas
特性|とくせい|karakteristik
性質|せいしつ|sifat
傾向分析|けいこうぶんせき|analisis tren
過程|かてい|proses
段階|だんかい|tahapan
初期|しょき|tahap awal
終盤|しゅうばん|tahap akhir
最終|さいしゅう|terakhir
前半|ぜんはん|paruh pertama
後半|こうはん|paruh kedua
全体|ぜんたい|keseluruhan
一部|いちぶ|sebagian
部分|ぶぶん|bagian
箇所|かしょ|lokasi atau bagian
事項|じこう|hal atau butir
項目|こうもく|kategori atau butir
内容|ないよう|isi
詳細|しょうさい|rincian
概要|がいよう|gambaran umum
要点|ようてん|poin utama
要約|ようやく|ringkasan
例示|れいじ|pemberian contoh
記述|きじゅつ|uraian tertulis
説明|せつめい|penjelasan
解説|かいせつ|pembahasan
設問|せつもん|pertanyaan dalam soal
解答|かいとう|jawaban soal
回答|かいとう|respons atau jawaban
選択肢|せんたくし|pilihan jawaban
正解|せいかい|jawaban benar
不正解|ふせいかい|jawaban salah
空欄|くうらん|bagian kosong
誤り|あやまり|kesalahan
正誤|せいご|benar atau salah
出題|しゅつだい|pemberian soal
試験時間|しけんじかん|durasi ujian
制限時間|せいげんじかん|batas waktu
配点|はいてん|alokasi nilai
得点|とくてん|skor yang diperoleh
満点|まんてん|nilai penuh
採点|さいてん|penilaian skor
合格基準|ごうかくきじゅん|batas kelulusan
受験|じゅけん|mengikuti ujian
受験者|じゅけんしゃ|peserta ujian
受験票|じゅけんひょう|kartu peserta ujian
試験会場|しけんかいじょう|lokasi ujian
試験官|しけんかん|pengawas ujian
模擬試験|もぎしけん|simulasi ujian
練習問題|れんしゅうもんだい|soal latihan
復習|ふくしゅう|mengulang pelajaran
予習|よしゅう|belajar sebelum pelajaran
学習|がくしゅう|pembelajaran
自習|じしゅう|belajar mandiri
勉強|べんきょう|belajar
教材|きょうざい|materi pembelajaran
参考書|さんこうしょ|buku referensi
参考資料|さんこうしりょう|bahan referensi
出典|しゅってん|sumber rujukan
参照|さんしょう|merujuk
本文|ほんぶん|teks utama
文章|ぶんしょう|kalimat atau teks
文|ぶん|kalimat
段落|だんらく|paragraf
語彙|ごい|kosakata
単語|たんご|kata
用語|ようご|istilah
熟語|じゅくご|kata majemuk atau idiom
発音|はつおん|pelafalan
読み方|よみかた|cara membaca
意味|いみ|arti
文法|ぶんぽう|tata bahasa
助詞|じょし|partikel
動詞|どうし|kata kerja
名詞|めいし|kata benda
形容詞|けいようし|kata sifat
副詞|ふくし|kata keterangan
接続詞|せつぞくし|kata penghubung
敬語|けいご|bahasa hormat
丁寧語|ていねいご|bahasa sopan
尊敬語|そんけいご|bahasa penghormatan
謙譲語|けんじょうご|bahasa merendahkan diri
辞書形|じしょけい|bentuk kamus
否定形|ひていけい|bentuk negatif
過去形|かこけい|bentuk lampau
受身形|うけみけい|bentuk pasif
使役形|しえきけい|bentuk kausatif
可能形|かのうけい|bentuk kemampuan
命令形|めいれいけい|bentuk perintah
禁止|きんし|larangan
活用|かつよう|konjugasi atau pemanfaatan
自動詞|じどうし|kata kerja intransitif
他動詞|たどうし|kata kerja transitif
類義語|るいぎご|sinonim
反対語|はんたいご|antonim
同音異義語|どうおんいぎご|kata berbunyi sama dengan arti berbeda
する|する|melakukan
なる|なる|menjadi
ある|ある|ada (benda) atau memiliki
いる|いる|ada (makhluk hidup)
要る|いる|memerlukan
できる|できる|bisa atau selesai dibuat
行う|おこなう|melaksanakan
行く|いく|pergi
来る|くる|datang
帰る|かえる|pulang
戻る|もどる|kembali
進む|すすむ|maju
進める|すすめる|memajukan atau melanjutkan
遅れる|おくれる|terlambat
間に合う|まにあう|tepat waktu
終わる|おわる|berakhir
終える|おえる|menyelesaikan
始まる|はじまる|dimulai
始める|はじめる|memulai
続く|つづく|berlanjut
続ける|つづける|melanjutkan
止まる|とまる|berhenti
止める|とめる|menghentikan
休む|やすむ|beristirahat atau absen
働く|はたらく|bekerja
動く|うごく|bergerak
動かす|うごかす|menggerakkan
立つ|たつ|berdiri
座る|すわる|duduk
立ち上がる|たちあがる|berdiri atau bangkit
歩く|あるく|berjalan
走る|はしる|berlari
急ぐ|いそぐ|bergegas
待つ|まつ|menunggu
並ぶ|ならぶ|berbaris
並べる|ならべる|menata berjajar
集まる|あつまる|berkumpul
集める|あつめる|mengumpulkan
分かれる|わかれる|terbagi atau berpisah
分ける|わける|membagi
分かる|わかる|memahami
知る|しる|mengetahui
覚える|おぼえる|mengingat atau menghafal
忘れる|わすれる|melupakan
思う|おもう|berpikir atau merasa
考える|かんがえる|memikirkan
調べる|しらべる|memeriksa atau mencari tahu
確かめる|たしかめる|memastikan
気づく|きづく|menyadari
気をつける|きをつける|berhati-hati
気を配る|きをくばる|memberikan perhatian pada sekitar
見つける|みつける|menemukan
見つかる|みつかる|ditemukan
探す|さがす|mencari
見る|みる|melihat
見せる|みせる|memperlihatkan
聞く|きく|mendengar atau bertanya
聞こえる|きこえる|terdengar
訊く|きく|bertanya
尋ねる|たずねる|bertanya atau meminta keterangan
答える|こたえる|menjawab
話す|はなす|berbicara
言う|いう|mengatakan
伝える|つたえる|menyampaikan
伝わる|つたわる|tersampaikan
教える|おしえる|mengajar atau memberi tahu
習う|ならう|belajar dari seseorang
学ぶ|まなぶ|mempelajari
読み上げる|よみあげる|membaca dengan suara
読む|よむ|membaca
書く|かく|menulis
描く|えがく|menggambar
記す|しるす|mencatat atau menandai
残す|のこす|menyisakan
残る|のこる|tersisa
消す|けす|menghapus atau mematikan
消える|きえる|hilang atau padam
付ける|つける|memasang atau menambahkan
付く|つく|menempel
貼る|はる|menempelkan
剥がす|はがす|mengelupas
剥がれる|はがれる|terkelupas
外す|はずす|melepaskan
外れる|はずれる|terlepas
取り付ける|とりつける|memasang
取り外す|とりはずす|melepas
入れる|いれる|memasukkan
入る|はいる|masuk
出す|だす|mengeluarkan
出る|でる|keluar
持つ|もつ|memegang atau membawa
持ち上げる|もちあげる|mengangkat
持ち運ぶ|もちはこぶ|membawa dan mengangkut
運ぶ|はこぶ|mengangkut
積む|つむ|menumpuk atau memuat
積み上げる|つみあげる|menumpuk ke atas
積み下ろす|つみおろす|membongkar muatan
下ろす|おろす|menurunkan
上げる|あげる|menaikkan
上がる|あがる|naik
下げる|さげる|menurunkan
下がる|さがる|turun
押す|おす|menekan
引く|ひく|menarik
押さえる|おさえる|menahan atau menekan
押し込む|おしこむ|mendorong masuk
引き出す|ひきだす|menarik keluar
引っ張る|ひっぱる|menarik
回す|まわす|memutar
回る|まわる|berputar
曲げる|まげる|membengkokkan
曲がる|まがる|membengkok atau berbelok
折る|おる|mematahkan atau melipat
折れる|おれる|patah atau terlipat
割る|わる|memecahkan atau membagi
割れる|われる|pecah
壊す|こわす|merusak
壊れる|こわれる|rusak
破る|やぶる|merobek atau melanggar
破れる|やぶれる|robek
切る|きる|memotong
切れる|きれる|terpotong atau habis
削る|けずる|mengikis atau mengurangi
削れる|けずれる|terkikis
磨く|みがく|menggosok atau memoles
研ぐ|とぐ|mengasah bilah atau mencuci beras
擦る|こする|menggosok
拭く|ふく|mengelap
拭き取る|ふきとる|menyeka
洗う|あらう|mencuci
すすぐ|すすぐ|membilas
流す|ながす|mengalirkan
流れる|ながれる|mengalir
漏らす|もらす|membocorkan
漏れる|もれる|bocor
濡らす|ぬらす|membasahi
濡れる|ぬれる|basah
乾かす|かわかす|mengeringkan
乾く|かわく|menjadi kering
汚す|よごす|mengotori
汚れる|よごれる|menjadi kotor
掃く|はく|menyapu
拾う|ひろう|memungut
捨てる|すてる|membuang
片付ける|かたづける|membereskan
片付く|かたづく|menjadi rapi atau selesai
しまう|しまう|menyimpan atau membereskan
入れ替える|いれかえる|mengganti atau menukar
入れ替わる|いれかわる|berganti
交換する|こうかんする|menukar atau mengganti
換える|かえる|menukar
変える|かえる|mengubah
変わる|かわる|berubah
替える|かえる|mengganti
取り替わる|とりかわる|terganti
切り替える|きりかえる|mengalihkan atau mengganti
切り替わる|きりかわる|beralih
取り出す|とりだす|mengeluarkan
取り込む|とりこむ|memasukkan atau mengambil masuk
取り逃がす|とりにがす|gagal menangkap
取り付け|とりつけ|pemasangan
取り違える|とりちがえる|salah mengambil atau tertukar
取り消す|とりけす|membatalkan
取り消し|とりけし|pembatalan
取りまとめる|とりまとめる|menghimpun atau merangkum
まとめる|まとめる|merangkum atau mengumpulkan
まとまる|まとまる|terkumpul atau mencapai kesepakatan
整う|ととのう|tertata atau siap
揃える|そろえる|menyeragamkan atau melengkapi
揃う|そろう|lengkap atau seragam
合わせる|あわせる|menyesuaikan atau menggabungkan
合う|あう|cocok
混ぜる|まぜる|mencampur
混ざる|まざる|tercampur
混じる|まじる|bercampur
混ぜ合わせる|まぜあわせる|mencampurkan
こねる|こねる|menguleni
練る|ねる|menguleni atau merumuskan
伸ばす|のばす|memanjangkan
伸びる|のびる|memanjang
縮める|ちぢめる|memendekkan
縮む|ちぢむ|menyusut
固める|かためる|mengeraskan
固まる|かたまる|mengeras atau menggumpal
溶かす|とかす|melarutkan atau mencairkan
溶ける|とける|larut atau mencair
凍らせる|こおらせる|membekukan
凍る|こおる|membeku
冷やす|ひやす|mendinginkan
冷える|ひえる|menjadi dingin
冷ます|さます|membiarkan atau membuat menjadi dingin
冷める|さめる|menjadi lebih dingin
温める|あたためる|menghangatkan
温まる|あたたまる|menjadi hangat
熱する|ねっする|memanaskan
沸かす|わかす|mendidihkan
沸く|わく|mendidih
焼く|やく|memanggang
焼ける|やける|terpanggang atau matang
煮る|にる|merebus atau memasak dengan cairan
煮える|にえる|matang karena direbus
茹でる|ゆでる|merebus dalam air
蒸す|むす|mengukus
揚げる|あげる|menggoreng dalam minyak
炒める|いためる|menumis
焦がす|こがす|membuat gosong
焦げる|こげる|gosong
炊く|たく|menanak nasi
漬ける|つける|merendam atau mengasinkan
浸す|ひたす|merendam
絞る|しぼる|memeras atau mempersempit
注ぐ|そそぐ|menuangkan
こぼす|こぼす|menumpahkan
こぼれる|こぼれる|tumpah
ふるう|ふるう|mengayak atau mengerahkan
盛る|もる|menyajikan atau menumpuk
盛り付ける|もりつける|menata makanan
包む|つつむ|membungkus
巻く|まく|menggulung
巻き付ける|まきつける|melilitkan
詰める|つめる|mengisi rapat
詰まる|つまる|tersumbat atau terisi penuh
塞ぐ|ふさぐ|menutup atau menyumbat
塞がる|ふさがる|tertutup atau tersumbat
開ける|あける|membuka
開く|あく|terbuka
開封する|かいふうする|membuka kemasan
閉める|しめる|menutup
閉まる|しまる|tertutup
締める|しめる|mengencangkan
締まる|しまる|menjadi kencang
締め付ける|しめつける|mengencangkan dengan kuat
緩める|ゆるめる|melonggarkan
緩む|ゆるむ|mengendur
留める|とめる|mengaitkan atau menahan
留まる|とどまる|tetap berada atau berhenti
固定する|こていする|memasang tetap atau mengunci posisi
量る|はかる|menimbang atau mengukur volume
測る|はかる|mengukur
計る|はかる|mengukur waktu atau menghitung
数える|かぞえる|menghitung jumlah
計算する|けいさんする|menghitung
足す|たす|menambahkan
足りる|たりる|mencukupi
足りない|たりない|tidak mencukupi
引き算する|ひきざんする|mengurangkan
掛ける|かける|mengalikan atau menggantungkan
掛け合わせる|かけあわせる|mengalikan atau menyilangkan
割り切れる|わりきれる|habis dibagi
余る|あまる|tersisa berlebih
余らせる|あまらせる|menyisakan terlalu banyak
超える|こえる|melampaui
越える|こえる|melewati
満たす|みたす|memenuhi
増やす|ふやす|menambah
増える|ふえる|bertambah
減らす|へらす|mengurangi
減る|へる|berkurang
高まる|たかまる|meningkat
低める|ひくめる|menurunkan
低くする|ひくくする|membuat lebih rendah
抑制する|よくせいする|menekan atau mengendalikan
防止する|ぼうしする|mencegah
予防する|よぼうする|mencegah
発生する|はっせいする|terjadi atau muncul
起こる|おこる|terjadi
起こす|おこす|menyebabkan atau membangunkan
引き起こす|ひきおこす|menimbulkan
起きる|おきる|terjadi atau bangun
当たる|あたる|mengenai atau sesuai
ぶつかる|ぶつかる|bertabrakan
ぶつける|ぶつける|membenturkan
転ぶ|ころぶ|terjatuh
滑る|すべる|terpeleset
つまずく|つまずく|tersandung
落ちる|おちる|jatuh
落とす|おとす|menjatuhkan
倒れる|たおれる|roboh
倒す|たおす|merobohkan
挟む|はさむ|menjepit
挟まる|はさまる|tersangkut atau terjepit
巻き込む|まきこむ|menyeret atau melibatkan
刺す|さす|menusuk
触る|さわる|menyentuh
触れる|ふれる|bersentuhan
触れ合う|ふれあう|saling bersentuhan
近づく|ちかづく|mendekat
近づける|ちかづける|mendekatkan
離れる|はなれる|menjauh atau terpisah
離す|はなす|melepaskan atau menjauhkan
避難する|ひなんする|mengungsi
守る|まもる|menaati atau melindungi
守られる|まもられる|dilindungi atau dipatuhi
破損する|はそんする|mengalami kerusakan
傷つく|きずつく|tergores atau terluka
傷つける|きずつける|melukai atau merusak
防ぐことができる|ふせぐことができる|dapat mencegah
確保する|かくほする|memastikan tersedia atau mengamankan
保つ|たもつ|mempertahankan
保たれる|たもたれる|dipertahankan
保護する|ほごする|melindungi
被る|かぶる|memakai di kepala atau mengalami kerugian
着る|きる|mengenakan pakaian
脱ぐ|ぬぐ|melepas pakaian
履く|はく|mengenakan sepatu atau pakaian bawah
着替える|きがえる|berganti pakaian
取り扱い|とりあつかい|penanganan
扱う|あつかう|menangani
使用する|しようする|menggunakan
使う|つかう|menggunakan
用いる|もちいる|menggunakan
利用する|りようする|memanfaatkan
活用する|かつようする|memanfaatkan secara efektif
求める|もとめる|meminta atau mencari nilai
必要とする|ひつようとする|membutuhkan
必要になる|ひつようになる|menjadi diperlukan
要する|ようする|memerlukan
費やす|ついやす|menghabiskan waktu atau biaya
かかる|かかる|memerlukan waktu atau biaya
かける|かける|mengeluarkan waktu atau biaya; menggantung
支払う|しはらう|membayar
払う|はらう|membayar atau menyingkirkan
買う|かう|membeli
売る|うる|menjual
注文する|ちゅうもんする|memesan
発注する|はっちゅうする|membuat pesanan
受注する|じゅちゅうする|menerima pesanan
届ける|とどける|mengantarkan
届く|とどく|sampai
送る|おくる|mengirim
受け取る|うけとる|menerima
受け入れる|うけいれる|menerima
受ける|うける|menerima atau mengikuti
受け渡す|うけわたす|menyerahkan
渡す|わたす|menyerahkan
渡る|わたる|menyeberang
返す|かえす|mengembalikan
返る|かえる|kembali
預ける|あずける|menitipkan
預かる|あずかる|menerima titipan
貸す|かす|meminjamkan
借りる|かりる|meminjam
預金|よきん|simpanan bank
引き出し|ひきだし|penarikan uang atau laci
振込|ふりこみ|transfer bank
振替|ふりかえ|pemindahan atau penggantian jadwal
口座|こうざ|rekening
通帳|つうちょう|buku tabungan
現金|げんきん|uang tunai
硬貨|こうか|koin
紙幣|しへい|uang kertas
お釣り|おつり|uang kembalian
領収書|りょうしゅうしょ|kuitansi
請求書|せいきゅうしょ|tagihan atau faktur
見積書|みつもりしょ|surat penawaran harga
支払い|しはらい|pembayaran
振り込み|ふりこみ|transfer bank
引き落とし|ひきおとし|debit otomatis
残高|ざんだか|saldo
手数料|てすうりょう|biaya layanan
税金|ぜいきん|pajak
所得税|しょとくぜい|pajak penghasilan
消費税|しょうひぜい|pajak konsumsi
保険料|ほけんりょう|premi asuransi
年金|ねんきん|pensiun
国民年金|こくみんねんきん|pensiun nasional
厚生年金|こうせいねんきん|pensiun karyawan
国民健康保険|こくみんけんこうほけん|asuransi kesehatan nasional
役所|やくしょ|kantor pemerintahan
市役所|しやくしょ|balai kota
区役所|くやくしょ|kantor distrik
住民票|じゅうみんひょう|salinan catatan kependudukan
住民登録|じゅうみんとうろく|pendaftaran penduduk
住所|じゅうしょ|alamat
氏名|しめい|nama lengkap
生年月日|せいねんがっぴ|tanggal lahir
国籍|こくせき|kewarganegaraan
本人確認|ほんにんかくにん|verifikasi identitas
身分証明書|みぶんしょうめいしょ|dokumen identitas
旅券|りょけん|paspor
更新|こうしん|perpanjangan atau pembaruan
変更|へんこう|perubahan
変更届|へんこうとどけ|laporan perubahan
手続き|てつづき|prosedur administrasi
申請書|しんせいしょ|formulir permohonan
提出|ていしゅつ|penyerahan dokumen
受理|じゅり|penerimaan resmi
通知|つうち|pemberitahuan
通知書|つうちしょ|surat pemberitahuan
証明書|しょうめいしょ|surat keterangan
印鑑|いんかん|stempel nama
郵便局|ゆうびんきょく|kantor pos
郵便番号|ゆうびんばんごう|kode pos
配達|はいたつ|pengantaran
宅配便|たくはいびん|layanan pengiriman paket
再配達|さいはいたつ|pengiriman ulang
不在票|ふざいひょう|pemberitahuan pengantaran saat tidak di rumah
受取人|うけとりにん|penerima
差出人|さしだしにん|pengirim
宛先|あてさき|alamat tujuan
転居|てんきょ|pindah tempat tinggal
引っ越し|ひっこし|pindah rumah
賃貸|ちんたい|sewa
家賃|やちん|uang sewa rumah
敷金|しききん|deposit sewa
礼金|れいきん|uang terima kasih kepada pemilik sewa
光熱費|こうねつひ|biaya listrik, gas, dan pemanas
水道料金|すいどうりょうきん|tagihan air
電気料金|でんきりょうきん|tagihan listrik
ガス料金|ガスりょうきん|tagihan gas
粗大ごみ|そだいごみ|sampah berukuran besar
収集日|しゅうしゅうび|hari pengumpulan sampah
分別|ぶんべつ|pemilahan
資源|しげん|sumber daya
地域|ちいき|wilayah
町内会|ちょうないかい|perkumpulan warga lingkungan
公共施設|こうきょうしせつ|fasilitas umum
駅|えき|stasiun
改札|かいさつ|gerbang tiket
乗車券|じょうしゃけん|tiket perjalanan
定期券|ていきけん|tiket langganan
運賃|うんちん|tarif transportasi
乗換|のりかえ|transit atau pergantian kendaraan
乗り換え|のりかえ|transit
乗り場|のりば|tempat naik kendaraan
降り場|おりば|tempat turun kendaraan
終電|しゅうでん|kereta terakhir
始発|しはつ|keberangkatan pertama
時刻表|じこくひょう|jadwal keberangkatan
遅延証明書|ちえんしょうめいしょ|surat keterangan keterlambatan
通勤|つうきん|perjalanan ke tempat kerja
通学|つうがく|perjalanan ke sekolah
通勤手当|つうきんてあて|tunjangan transportasi kerja
自転車|じてんしゃ|sepeda
交通事故|こうつうじこ|kecelakaan lalu lintas
交通規則|こうつうきそく|peraturan lalu lintas
横断歩道|おうだんほどう|zebra cross
信号|しんごう|lampu atau sinyal lalu lintas
病院|びょういん|rumah sakit
診療所|しんりょうじょ|klinik
診察|しんさつ|pemeriksaan oleh dokter
受付|うけつけ|resepsionis atau penerimaan
予約|よやく|reservasi
問診票|もんしんひょう|formulir riwayat gejala
処方箋|しょほうせん|resep dokter
薬局|やっきょく|apotek
服薬|ふくやく|minum obat
保険証|ほけんしょう|kartu bukti asuransi
症状|しょうじょう|gejala
体温|たいおん|suhu tubuh
血圧|けつあつ|tekanan darah
診断|しんだん|diagnosis
受診|じゅしん|mengikuti pemeriksaan medis
療養|りょうよう|perawatan atau pemulihan
欠勤届|けっきんとどけ|laporan absen kerja
病欠|びょうけつ|absen karena sakit
健康|けんこう|kesehatan
体調|たいちょう|kondisi tubuh
無理|むり|tidak memungkinkan atau memaksakan
無駄|むだ|pemborosan
無理なく|むりなく|tanpa memaksakan diri
無駄なく|むだなく|tanpa pemborosan
落ち着く|おちつく|menjadi tenang
慣れる|なれる|menjadi terbiasa
困る|こまる|mengalami kesulitan
困難|こんなん|kesulitan
容易|ようい|mudah
難しい|むずかしい|sulit
簡単|かんたん|mudah atau sederhana
複雑|ふくざつ|rumit
細かい|こまかい|kecil atau terperinci
細い|ほそい|tipis atau ramping
太い|ふとい|tebal atau besar diameter
厚い|あつい|tebal
薄い|うすい|tipis atau encer
濃い|こい|pekat
硬い|かたい|keras
柔らかい|やわらかい|lunak
重い|おもい|berat
軽い|かるい|ringan
長い|ながい|panjang
短い|みじかい|pendek
広い|ひろい|luas
狭い|せまい|sempit
高い|たかい|tinggi atau mahal
低い|ひくい|rendah
深い|ふかい|dalam
浅い|あさい|dangkal
強い|つよい|kuat
弱い|よわい|lemah
早い|はやい|awal atau cepat waktunya
速い|はやい|cepat kecepatannya
遅い|おそい|lambat atau terlambat
多い|おおい|banyak
少ない|すくない|sedikit
新しい|あたらしい|baru
古い|ふるい|lama atau tua
良い|よい|baik
悪い|わるい|buruk
正しい|ただしい|benar
間違い|まちがい|kesalahan
明らか|あきらか|jelas
曖昧|あいまい|ambigu atau tidak jelas
明確|めいかく|jelas dan tegas
不明|ふめい|tidak diketahui
不安|ふあん|kekhawatiran
安心|あんしん|rasa tenang
慎重|しんちょう|berhati-hati
丁寧|ていねい|teliti atau sopan
雑|ざつ|asal-asalan atau tidak rapi
面倒|めんどう|merepotkan
丈夫|じょうぶ|kuat atau tahan lama
十分|じゅうぶん|cukup
不十分|ふじゅうぶん|tidak memadai
過剰|かじょう|berlebihan
不足|ふそく|kekurangan
過大|かだい|terlalu besar
過少|かしょう|terlalu sedikit
適量|てきりょう|jumlah yang tepat
適温|てきおん|suhu yang sesuai
迅速|じんそく|cepat tanggap
正確|せいかく|akurat
確実|かくじつ|pasti atau andal
厳密|げんみつ|ketat dan tepat
厳重|げんじゅう|sangat ketat
厳しい|きびしい|ketat atau berat
緩い|ゆるい|longgar atau tidak ketat
著しい|いちじるしい|mencolok
激しい|はげしい|hebat atau intens
著しく|いちじるしく|secara mencolok
徐々に|じょじょに|secara bertahap
次第に|しだいに|berangsur-angsur
急に|きゅうに|tiba-tiba
突然|とつぜん|mendadak
すぐに|すぐに|segera
なるべく|なるべく|sebisa mungkin
できるだけ|できるだけ|sebisa mungkin
必ず|かならず|pasti atau wajib
必ずしも|かならずしも|belum tentu (diikuti bentuk negatif)
絶対に|ぜったいに|mutlak atau sama sekali
基本的に|きほんてきに|pada dasarnya
特に|とくに|khususnya
主として|しゅとして|terutama
まず|まず|pertama-tama
最初に|さいしょに|pada awalnya
最後に|さいごに|terakhir
次に|つぎに|selanjutnya
その後|そのご|setelah itu
同時に|どうじに|pada saat yang sama
順次|じゅんじ|secara berurutan
順に|じゅんに|sesuai urutan
交互に|こうごに|secara bergantian
別々に|べつべつに|secara terpisah
一緒に|いっしょに|bersama
まとめて|まとめて|sekaligus
個別に|こべつに|secara individual
一括|いっかつ|secara keseluruhan sekaligus
分割|ぶんかつ|pembagian
均等に|きんとうに|secara merata
少しずつ|すこしずつ|sedikit demi sedikit
一度に|いちどに|sekaligus
たびに|たびに|setiap kali
常に|つねに|selalu
普段|ふだん|biasanya
通常|つうじょう|normalnya
頻繁に|ひんぱんに|sering
たまに|たまに|sesekali
まれに|まれに|jarang
ほとんど|ほとんど|hampir semua atau hampir tidak
全く|まったく|sama sekali
全て|すべて|semuanya
全部|ぜんぶ|seluruhnya
一切|いっさい|seluruhnya atau sama sekali
むしろ|むしろ|justru
例えば|たとえば|misalnya
つまり|つまり|dengan kata lain
すなわち|すなわち|yakni
または|または|atau
もしくは|もしくは|atau
及び|および|dan
並びに|ならびに|serta
かつ|かつ|dan sekaligus
あるいは|あるいは|atau mungkin
また|また|juga atau lagi
さらに|さらに|lebih lanjut
そのため|そのため|karena itu
このため|このため|karena hal ini
その結果|そのけっか|sebagai hasilnya
よって|よって|oleh karena itu
ゆえに|ゆえに|oleh sebab itu
従って|したがって|oleh karena itu
しかし|しかし|namun
けれども|けれども|tetapi
にもかかわらず|にもかかわらず|meskipun demikian
逆に|ぎゃくに|sebaliknya
一方|いっぽう|di satu sisi
なお|なお|sebagai tambahan
なおかつ|なおかつ|dan terlebih lagi
ただ|ただ|hanya atau namun
ただし書き|ただしがき|ketentuan pengecualian
原則|げんそく|prinsip umum
例外|れいがい|pengecualian
場合|ばあい|keadaan atau jika
条件付き|じょうけんつき|bersyarat
無条件|むじょうけん|tanpa syarat
とともに|とともに|bersamaan dengan
によって|によって|bergantung pada atau melalui
により|により|oleh atau melalui
に対して|にたいして|terhadap
について|について|mengenai
に関して|にかんして|berkaitan dengan
に基づいて|にもとづいて|berdasarkan
に従って|にしたがって|mengikuti atau seiring
に沿って|にそって|sesuai dengan
に応じて|におうじて|menyesuaikan dengan
に伴って|にともなって|seiring dengan
において|において|di atau dalam konteks
にわたって|にわたって|selama atau mencakup
に限って|にかぎって|terbatas hanya pada
に限らず|にかぎらず|tidak terbatas pada
を含めて|をふくめて|termasuk
を除いて|をのぞいて|kecuali
を通じて|をつうじて|melalui atau sepanjang
をもとに|をもとに|berdasarkan
を踏まえて|をふまえて|dengan mempertimbangkan
を目的として|をもくてきとして|dengan tujuan
ことが望ましい|ことがのぞましい|sebaiknya atau diharapkan
必要がある|ひつようがある|diperlukan
おそれがある|おそれがある|berpotensi menimbulkan risiko
恐れがある|おそれがある|ada kekhawatiran atau risiko
可能性がある|かのうせいがある|ada kemungkinan
しなければならない|しなければならない|harus melakukan
してはならない|してはならない|tidak boleh melakukan
する必要がない|するひつようがない|tidak perlu melakukan
することができる|することができる|dapat melakukan
することがある|することがある|terkadang terjadi atau dilakukan
するように|するように|agar melakukan
するために|するために|untuk melakukan
してから|してから|setelah melakukan
する前に|するまえに|sebelum melakukan
した後で|したあとで|setelah melakukan
の際|のさい|pada saat
際に|さいに|ketika
に先立ち|にさきだち|sebelum dimulai
ごとに|ごとに|setiap
につき|につき|per atau karena
当たり|あたり|per satuan
おきに|おきに|setiap interval
最小|さいしょう|minimal
最大|さいだい|maksimal
上限|じょうげん|batas atas
下限|かげん|batas bawah
超過|ちょうか|melampaui batas
過半数|かはんすう|lebih dari separuh
半数|はんすう|separuh jumlah
半数以上|はんすういじょう|separuh atau lebih
同等|どうとう|setara
同一|どういつ|identik
同様|どうよう|serupa
異常なし|いじょうなし|tidak ada ketidaknormalan
問題なし|もんだいなし|tidak ada masalah
変更なし|へんこうなし|tidak ada perubahan
該当なし|がいとうなし|tidak ada yang sesuai
未確認|みかくにん|belum diperiksa
確認済み|かくにんずみ|sudah diperiksa
使用済み|しようずみ|sudah digunakan
未使用|みしよう|belum digunakan
未処理|みしょり|belum diproses
処理済み|しょりずみ|sudah diproses
未提出|みていしゅつ|belum diserahkan
提出済み|ていしゅつずみ|sudah diserahkan
中間|ちゅうかん|bagian tengah
時点|じてん|titik waktu
現在|げんざい|saat ini
過去|かこ|masa lalu
将来|しょうらい|masa depan
今後|こんご|ke depannya
当初|とうしょ|pada awalnya
従来|じゅうらい|selama ini atau konvensional
既存|きそん|yang sudah ada
新規|しんき|baru
最新|さいしん|terbaru
次回|じかい|kesempatan berikutnya
今回|こんかい|kesempatan kali ini
前回|ぜんかい|kesempatan sebelumnya
先ほど|さきほど|barusan
先に|さきに|lebih dahulu
後で|あとで|nanti atau kemudian
後ほど|のちほど|nanti (sopan)
当面|とうめん|untuk sementara waktu
今すぐ|いますぐ|sekarang juga
お疲れ様です|おつかれさまです|salam penghargaan atas kerja keras
お先に失礼します|おさきにしつれいします|permisi, saya pulang lebih dahulu
おはようございます|おはようございます|selamat pagi
ありがとうございます|ありがとうございます|terima kasih
申し訳ありません|もうしわけありません|mohon maaf
すみません|すみません|permisi atau maaf
承知しました|しょうちしました|baik, saya mengerti (sopan)
かしこまりました|かしこまりました|baik, saya mengerti (sangat sopan)
了解しました|りょうかいしました|baik, saya mengerti
確認します|かくにんします|saya akan memeriksa
確認してください|かくにんしてください|tolong periksa
少々お待ちください|しょうしょうおまちください|mohon tunggu sebentar
もう一度お願いします|もういちどおねがいします|tolong ulangi sekali lagi
教えてください|おしえてください|tolong beri tahu atau ajari
分かりません|わかりません|saya tidak mengerti
大丈夫です|だいじょうぶです|tidak apa-apa atau baik-baik saja
気をつけてください|きをつけてください|harap berhati-hati
お願いします|おねがいします|mohon bantuannya
失礼します|しつれいします|permisi
失礼しました|しつれいしました|mohon maaf atas ketidaksopanan
お世話になっております|おせわになっております|terima kasih atas bantuan dan kerja sama selama ini
よろしくお願いします|よろしくおねがいします|mohon bantuan dan kerja samanya
発揮|はっき|menunjukkan atau mengerahkan kemampuan
発揮する|はっきする|menunjukkan atau mengerahkan kemampuan
貢献|こうけん|kontribusi
達成|たっせい|pencapaian
不足する|ふそくする|tidak mencukupi
訪ねる|たずねる|mengunjungi
発注|はっちゅう|pemesanan barang kepada pemasok
受注|じゅちゅう|penerimaan pesanan
入出庫|にゅうしゅっこ|barang masuk dan keluar gudang
工程異常|こうていいじょう|kondisi proses yang tidak normal
品質特性|ひんしつとくせい|karakteristik mutu
異物混入|いぶつこんにゅう|masuknya benda asing`;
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