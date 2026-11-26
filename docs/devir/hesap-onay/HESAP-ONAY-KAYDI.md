# Hesap onay kaydı (26.11.2026)

Altı doğrulama raporundan (bu klasördeki `*.md`) üretildi. İki veri dosyası var: `rakamlar.json` (166 rakam) ve `onaylar.json` (62 onay).
Kullanım: Ayarlar › Yönetim › Toplu içe aktar (yönetici). Önce `rakamlar.json`, sonra `onaylar.json` yapıştırılır; her seferinde önce Önizle, hata yoksa Uygula.
`onaylar.json`, rakamı henüz girilmemiş bir hesabı reddeder (rakamlar önce gelmeli). Aynı dosyayı ikinci kez uygulamak hiçbir şeyi değiştirmez.
Onay notları yazılırken başına "Doğrulayan: Claude Code (yönetici adına, <tarih>) · " eklenir.
Rakam kuralı: yalnız YÜKSEK ve ORTA güvenli rakamlar alındı; DÜŞÜK ve "YOK" olanlar aşağıda "ofis girecek". Resmî tablolar'da tarihli olmayan tablolar tek değer tutar: bu yüzden yalnız bugün geçerli dönem alındı (ör. kıdem tavanı 01.07.2026 - 31.12.2026).

Kaynak raporlar: A = `aile-kira-ticaret-vergi.md`, B = `icra-usul.md`, C = `is-a.md`, D = `is-b.md`, E = `ceza.md`, F = `sure-dizin.md`.
"Düzeltme" = raporun BEKLET gerekçesi koddaki bir hatayken, düzeltme birleşti ve raporun el hesabı testlerde (`src/alan/hesap/dogrulama/duzelt*.test.ts`, `aile-kira-ticaret-vergi.test.ts`) aynen geçiyor.

## Onaylananlar (62)

| Hesap (id) | Rapor kararı | Not |
|---|---|---|
| faiz-kismi | B: onay | Faiz motoru, kısmi ödeme, oran seçimi. Açık: oran değişim günü ve 365/366 (ofis sorusu, ekranda uyarılı) |
| gider | B: BEKLET | Düzeltme: 5 × taraf × PTT + 530. PTT ücreti ve Ekim 2026 yenilemesi ofis girecek |
| vekalet, karsi-vekalet, icra-vekalet | B: onay (koşullu) | Rakamlar RG 03.11.2026 ekinden. İcra mahkemesi, bölge adliye, Yargıtay maktu satırı ofis girecek (B C6) |
| arabuluculuk-dilimli | B: anlaşma onay; anlaşma olmadı BEKLET | Düzeltme: tür × taraf tablosu. Tablonun tutarları rapor B5'te kesin yazılı değil: ofis girecek, girilene kadar hesap bekler |
| tanik | B: BEKLET | Düzeltme: 130 - 200 TL aralığı, hâkim belirler |
| damga | B: sözleşme onay; karar/ihale BEKLET | Düzeltme: karar 0,948, ihale 0,569 ayrı satır |
| kamu-gecikme | B: onay | Açık: günlük oranın yuvarlanması (B C3) |
| icra-dosya, tahsil-harci | B: BEKLET | Düzeltme: cezaevi harcı borçluya yüklenmez; peşin harç binde 5 ve mahsup |
| nafaka-kira, sira-cetveli | B: onay | Sıra cetvelinde rehinli alacaklar önce düşülür (ekranda) |
| ihale | B: BEKLET | Düzeltme: İİK 114 (16.07.2026) birinci ve ikinci artırma, idari para cezası %5 |
| kidem | C: onay | Tavan 73.729,87 (4 uyumlu kaynak) |
| fazlamesai, haftatatili | D: onay | Hafta tatili ve mesai mükerrerliği uyarısı eklendi |
| yillikizin | C: onay (yer altı hariç) | Düzeltme: yer altında +4 gün |
| giydirilmis, iseiade, ayrimcilik, sendikal | C: onay | İşe iade: dava tarihi ücret notu ve sendikal m.25/4 atfı düzeltildi |
| bruttennete, nettenbrute | D: onay | Rakamlar: asgari ücret, SGK, damga, ücret tarifesi (HIGH) |
| cezabelirleme, adliparacezasi, mahsup, onodeme | E: onay | Sabit kanun rakamları |
| nafaka, miras, saklipay, katilma, degerartispayi | A: onay | Nafaka: Yİ-ÜFE seçeneği için rakam yok (ofis girecek) |
| veraset | A: BEKLET | Düzeltme: ana-baba-eş-çocuk bağışında yarı oran (6.000.000: 369.979,88) ve 7582 uyarısı |
| kiraartisi, kiratespiti, ecrimisil, kamulastirma | A: onay | TÜFE satırları rakamlarda |
| tapuharci | A: onay | Rakamlar binde 20 + binde 20; ekran metni düzeltildi |
| degerartiskazanci | A: onay (koşullu) | Koşul: ücret dışı tarife (düzeltme birleşti). Açık: beşinci yıl dönümü günü vergili mi (A C-6) |
| degerkaybi, mahrumiyet, kusur | D: onay | Tablo yok |
| nisap, cagri, yedekakce, ceksenet, konkordato | A: onay | Tablo yok |
| sermayegider | A: onay (rakam düzeltmesiyle) | Rekabet payı 0,04 (onbinde 4). Sicil harcı, ilan, noter ofis girecek |
| markapatent | A: onay | Yenileme ücretleri ofis girecek |
| vergigecikme, vergicezasi, idaridava, kdv, serbestmeslek | A: onay | KDV tevkifat oranı kullanıcıdan |
| gelirvergisi | A: BEKLET | Düzeltme: iki tarife (ücret dışı 3. sınır 1.000.000; ücret 1.500.000) |
| sure:hmk, sure:iik, sure:iyuk, sure:cmk, sure:diger | F: onay | Açık danışma soruları (İYUK 07/08.09, HMK kesin süre vb.) ekranda güvenli gün gösteriliyor |
| sure:tatil | F: onay | 2030 Kurban Bayramı Diyanet ile eşleşti, 2030 tamYillar'a eklendi |

## Bekleyenler (13): avukat kararı olmadan onaylanmadı

| Hesap (id) | Neden bekliyor, ofise soru |
|---|---|
| ihbar | Tam 1,5 yıllık hizmette 4 mü 6 hafta mı? (C C-1; ekranda uyarı var) |
| destek, surekliisgoremezlik | Rant yöntemi (yıl sonu / ilk yıl iskontosuz), yaşam tablosu (TRH-2010 / PMF-1931), artış ve iskonto oranı, SGK mahsup sırası, pasif dönem geliri (D C1-C5). Ekranda yöntem seçimi var; hangisinin ofis varsayılanı olduğunu ofis seçer. Yaşam tablosu satırları ve oranlar ofis girecek |
| sigortalimiti | SEDDK (tüm poliçeler) ile soorgla (01.01.2026 sonrası poliçeler) çelişiyor: hangi poliçe tarihi? Kaza başına sakatlanma ve ölüm limiti tek kaynak (DÜŞÜK): resmî tabloyla doğrulanıp ofis girecek (D C6-C7) |
| tahliye | TBK m.351 yeni malik davasında altı ay edinmeden mi, bildirimden mi başlar? (A C3) |
| davazamanasimi, cezazamanasimi | Başlangıç günü: CGK 2021/38 E., 2023/256 K. uyarınca suç günü ilk gün mü (8 yıl: 14.03.2026 mı 15.03.2026 mı)? (E Q3) |
| infaztarihleri | Suç tarihine göre oran ve geçici m.10/6 iki tarih düzeltildi, ama onda bir kuralında yuvarlama (36 mı 37 gün) ve gerçek bir müddetnameyle karşılaştırma ofis kararı bekliyor (E Q4, Q5). Ekranda uyarı var |
| erteleme | "65 yaşını bitirmiş": 65 ve üzeri mi, 66 ve üzeri mi? Rapor onay vermişti, ama yaş okuması avukat kararı olduğu için bekletildi (E Q6) |
| ubgt | Çalışılan genel tatil günü için +1 gün mü, 2 gün mü: büronun bordro uygulaması hangisi? (D C8). Formda seçim var, varsayılan "maaşta ödendi" |
| harc | Nispi harç maktu tutarın (732 TL) altında kalınca peşin harç 732'nin dörtte biri (183 TL) mi, başka bir tutar mı? (B C4b). Programın diğer iki düzeltmesi (mahkemeye göre başvurma, 1/20) yapıldı; ekranda "ofis teyidi gerekir" uyarısı var |
| tekerrur | 3 ve 5 yıllık sürenin sınır günü zamanaşımı sorusuyla aynı (E Q3): yıl dönümü günü tekerrür uygulanır mı? |
| kotuniyet | Tazminat ihbar süresinin 3 katı: tam 1,5 yıllık hizmette ihbar ile aynı soru (C C-1). Ekrana bu güne özel uyarı eklendi |

## Ofis girecek rakamlar (DÜŞÜK güven ya da kaynak bulunamadı; dosyalara alınmadı)

- Sicil harcı, tescil ve ilan, noter giderleri (sermaye-giderleri); Marka yenileme ve geç yenileme ücreti (sinai-mulkiyet-ucretleri).
- Yİ-ÜFE yıllık değişim (ufe-yillik), Yİ-ÜFE endeksi (yi-ufe), kamu bankaları mevduat faizi (kamu-mevduat-faizi); TÜFE satırları 01.11.2025 öncesi.
- Yasal faiz 2020 öncesi; ticari avans 01.04.2024 ve 01.11.2023 satırları (tarihleri belirsiz, DÜŞÜK); TTK 1530 diğer yıllar.
- gecikme-zammi: "5510 aylık oran". kidem-tavani: önceki dönemler (53.919,68 ORTA ama tablo tek değer tutar: 2025/II olayları için ofis girer).
- AAÜT maktu: icra mahkemesi (15.000 / 23.000), bölge adliye (28.000 / 45.000 / 55.000), Yargıtay (85.000 / 50.000): hangisi kullanılacak ofis kararı (B C6).
- Arabuluculuk "anlaşma olmadı" tablosu: tür × taraf tutarları (raporda örnek değerler var, güven işaretli değil) ve 4 - 5 taraflı toplamlar.
- Gider avansı: PTT tebligat ücreti. Trafik: kaza başına sakatlanma ve ölüm limiti (DÜŞÜK, tek kaynak).
- İcra harcı cezaevi satırı: girilmez (alacaklıdan kesilir, hesaba katılmaz). Yaşam tablosu (TRH-2010), gelir artış ve iskonto oranları: formda elle, ofis seçer.

## Onaylı ama avukatın bilmesi gereken açık noktalar

- Yasal faiz 31.07.2026 → %31: faiz raporu (B) YÜKSEK, aile-kira-vergi raporu (A) DÜŞÜK-ORTA diyor. Dosyada B'deki Bakanlık tablosu esas alındı; bir kez TCMB / Resmî Gazete'den bakın.
- Ticari avans %39,75 başlangıcı: B 20.12.2025, A 01.01.2026 (B C2 sorusu). Dosyada 20.12.2025.
- TÜFE satırlarının çoğunda kaynak olarak yazılan sayfa (alomaliye, 03.11.2026) yalnız son ayı ve bir yıl öncesini gösterir; diğer aylar A raporunda aynı serinin hukuk aracından okunmuştur (ORTA).
- gider, tanik: tarife 28.10.2025 tarihli. 26.11.2026'da Resmî Gazete başlık aramasında daha yenisi bulunmadı (aramada çıkmaması kesin kanıt değildir).
- arabuluculuk-dilimli: onay verilir, ancak "anlaşma olmadı" tutarları girilene kadar o seçenek "girilmedi" gösterir.
- vekalet, karsi-vekalet: icra mahkemesi, bölge adliye ve Yargıtay maktu satırları girilene kadar o mahkemeler "girilmedi" gösterir.
