# U34 Words on screen: file:line old -> new (branch faz5/ux-dil)

## Done on the branch
| File:line | Old | New |
| --- | --- | --- |
| src/ui/kayitDurumu.ts (neden "kapali") | Yazma kapalı. | Kaydetmek için önce büroyu açın ve adınızı seçin. |
| src/ui/kayitDurumu.ts (new "dosyaYok") | (none) | Dosyaya kaydetmek için bir dosya seçin. (used by Şablonlar, Süre hesabı) |
| src/ui/kayitDurumu.ts (onizleme) | Yazılmadı. | Bu yalnız bir önizleme. |
| src/ui/kayitDurumu.ts (secildi / drive no read) | Klasör seçildi; dosya okunmadı. | Klasör seçildi ama dosya henüz oluşturulmadı. |
| src/ui/kayitDurumu.ts (revizyon) | Revizyon uyuşmuyor. | Dosya siz açtıktan sonra değişmiş; yeniden açıp deneyin. |
| src/ui/kayitDurumu.ts (okumaUyusmaz, sayfa, drive) | Okuma uyuşmuyor. | Kaydedilen dosya beklenenle uyuşmadı; yeniden deneyin. |
| src/ui/kayitDurumu.ts (hucreKlasor) | Klasör kimliği belgeyi kaydetmez. | Klasör bağlantısı belgeyi kaydetmez; dosyayı klasöre kaydedin. |
| src/ui/kayitDurumu.ts (new export YAZMA_YOK_NEDENI) | (per-file YAZMA_KAPALI "Önce tablolara bağlanın ve kim olduğunuzu seçin.") | Değişiklik yapmak için önce büroyu açın ve adınızı seçin. |
| src/ui/ekranlar/ortak/KayitEylemleri.tsx:19 | YAZMA_KAPALI const | uses YAZMA_YOK_NEDENI |
| src/ui/ekranlar/ayarlar/BirlestirCifti.tsx:160 | title "Önce tablolara bağlanın ve kim olduğunuzu seçin." | YAZMA_YOK_NEDENI |
| src/ui/app/YeniMenu.tsx:114 | Yazmak için tablolara bağlanın ve kim olduğunuzu seçin. | YAZMA_YOK_NEDENI |
| src/ui/app/Sayfalar.tsx:50 | Taslak bu ekranda kalır. Kaydedilmedi. Yazma kapalı. | ... Kaydedilmedi. Dosyaya kaydetmek için bir dosya seçin. |
| src/ui/ekranlar/hukuk/HukukSayfa.tsx:87 | Kaydedilmedi. Yazma kapalı. | Kaydedilmedi. Dosyaya kaydetmek için bir dosya seçin. |
| src/ui/ekranlar/hukuk/HukukSayfa.tsx:88 (title) | Yazma kapalı. Bir dosyaya süre yazılmaz. | Süreyi kaydetmek için önce bir dosya seçin. |
| src/ui/ekranlar/hukuk/Emsal.tsx:15 (title) | Yazma kapalı. | Emsal ekleme henüz açılmadı. |
| src/ui/ekranlar/hukuk/Emsal.tsx:18 | Emsaller bu okumada yok. | Emsaller şu an gösterilemiyor; sayfayı yenileyip yeniden deneyin. |
| src/ui/ekranlar/hukuk/Emsal.tsx:19, src/ui/app/bosMetin.ts:3 | Bu sekme okundu ve bir başlık tekrarladığı için yalnız okunur. | Bu liste yalnız görüntülenebilir; yönetici tablonun düzenini düzeltince açılır. (one exported YINELENEN) |
| src/ui/ekranlar/belge/BelgeListesi.tsx:103 | Belge kayıtları bu okumada yok. | Belge kayıtları şu an gösterilemiyor; sayfayı yenileyip yeniden deneyin. |
| src/ui/ekranlar/belge/YeniBelge.tsx:33 | Boş iskelet / Ofis iskeleti | Boş sayfa / Ofis şablonu |
| src/ui/ekranlar/belge/YeniBelge.tsx:41 | Hiçbir belge işaretli değil. Taslak dosya bilgilerinden kurulur. | Belge seçmezseniz taslak dosyanın bilgileriyle başlar. |
| src/ui/ekranlar/ortak/TakvimSecimi.tsx:53,70 | Takvime ekle (ticked) · Bu büro için yazılabilir takvim tanımlı değil | Takvime ekle (kapalı), disabled and unticked · Büronun takvimini yönetici bağlayınca açılır |
| src/ui/ekranlar/ayarlar/GrupSayfalari.tsx:67 | ... Program henüz bir hücre yazmaz. | sentence removed |
| src/ui/app/yanitGorunumu.ts:51 | … ve N hücre daha | … ve N değer daha |
| src/cekirdek/hata.ts:8 | Bu hücre siz okuduktan sonra değişti. | Bu bilgi siz açtıktan sonra değişti. |
| src/cekirdek/hata.ts:10 | Yazılan hücre okununca uyuşmuyor. | Kaydedilen bilgi yeniden okununca uyuşmadı. |
| src/cekirdek/hata.ts:165 | Bu satır, aynı işlemdeki başka bir hücre yüzünden bekliyor. | Bu kayıt, aynı işlemdeki başka bir bilgi yüzünden bekliyor. |
| src/cekirdek/hata.ts:196 | Hücre aralığı okunamadı: {aralik}. | Tablodaki aralık okunamadı: {aralik}. |
| src/ui/ekranlar/baglan/AktarimRaporu.tsx:224 (admin) | N denetim geçmedi; yazma kapalı. | ...; veritabanına yazılmaz. |
| src/ui/ekranlar/baglan/useAktarim.ts:55 (admin) | Yazma kapalı: N denetim geçmedi | Veritabanına yazılmaz: N denetim geçmedi |
| src/alan/masraf/sorgular.ts:17 | MASRAF_EKRAN (unused export with "hücre" text) | removed as dead code |

## After-merge wiring (files owned by the six helpers; the banned-phrase test lists them in its IZIN table; delete each entry when applied)
| File | Old | New |
| --- | --- | --- |
| src/ui/ekranlar/dosya/Dosya.tsx:275 | Geçmiş bu okumada yok. Not ve yazışma hücre yazmaz. | Bu dosyada henüz kayıtlı bir hareket yok. |
| src/ui/ekranlar/dosya/Dosya.tsx:25 | const YAZMA_KAPALI = "Önce tablolara bağlanın ve kim olduğunuzu seçin."; | import { YAZMA_YOK_NEDENI } from "../../kayitDurumu"; use it for every YAZMA_KAPALI title |
| src/ui/ekranlar/dosya/Muvekkil.tsx:20, MuvekkilBilgiler.tsx:9 | same const | same: YAZMA_YOK_NEDENI |
| src/ui/ekranlar/takvim/TakvimSayfa.tsx:55 | title "Önce tablolara bağlanın ve kim olduğunuzu seçin." | YAZMA_YOK_NEDENI |
| src/ui/ekranlar/dosya/SureBlok.tsx:12 | Yazma kapalı. Bir kopya revizyon kontrolünü kanıtlayana kadar yazılmaz. | Süreyi kaydetmek için önce büroyu açın ve adınızı seçin. (or YAZMA_YOK_NEDENI) |
| src/ui/ekranlar/dosya/DosyaListesi.tsx:213 | Bu sekme okundu ve bir başlık tekrarladığı için yalnız okunur. | use YINELENEN from src/ui/app/bosMetin.ts |
| src/ui/ekranlar/mali/MaliSayfa.tsx:139 | Masraf defteri bu okumada yok / Kaydedilmedi. Deftere yazılmadı. | Masraf defteri şu an gösterilemiyor / Sayfayı yenileyip yeniden deneyin. |
| src/ui/ekranlar/mali/MaliSayfa.tsx:79 | {sekme} okunmadı | {sekme} şu an gösterilemiyor |
| src/ui/ekranlar/mali/MaliOzet.tsx:55 | Masraf gideri · N satır | Masraf gideri · N masraf (sheet-row word on a lawyer card) |
| src/ui/ekranlar/ortak/Eslesmemis*.tsx, EslesmemisDugmesi | "N satır" | not mine (Eşleşmemiş/Mali helper) |

## Not changed, on purpose
- src/ui/app/Giris.tsx:61,73 "Codex sayfasında Google köprüsü yoktur", "Bu açılış hücre yazmaz": obsolete gate, brief says do not touch; allow-listed in the test. Remove the Codex sentence when the gate is deleted.
- Admin-only tools (Ayarlar › Yönetim: VeriKaynagi "hücre hücre", Baglan, YazimPenceresi "hücre değişecek", "satır"): admin wording kept.
- Hukuk Gündem "Resmî Gazete sayısı henüz okunmadı", "Önce tablolara bağlanın." (a real button name): kept.
- Not yet searched in the six helpers' off-limits files: "kayıt" bare-noun cards, raw ids as titles, model ids (Asistan) were not found as banned phrases in editable files; Asistan model-id list not changed (needs its own task).

## Update after merging main (worktree was on an old commit)
Main's versions were kept for Sayfalar/SablonBos, YeniMenu (re-applied YAZMA_YOK_NEDENI), GrupSayfalari, HukukSayfa, TakvimSecimi (main already unticks/disables; added label "Takvime ekle (kapalı)"), Dosya Geçmiş ("Bu dosyada henüz kayıtlı bir hareket yok.").
Re-applied on merged code:
| File | Old | New |
| --- | --- | --- |
| src/ui/app/YeniMenu.tsx | Yazmak için tablolara bağlanın ve kim olduğunuzu seçin. | YAZMA_YOK_NEDENI |
| src/ui/ekranlar/hukuk/Emsal.tsx | Emsaller bu okumada yok. / Bu sekme okundu ve bir başlık tekrarladığı… | Emsaller şu an gösterilemiyor… / YINELENEN |
| dosya/DosyaBasligi, Muvekkil, MuvekkilBilgiler, DosyaMali, MuvekkilMali; takvim/TakvimSayfa (x2), SonucsuzDurusmalar | Önce tablolara bağlanın ve kim olduğunuzu seçin. | YAZMA_YOK_NEDENI |
| dosya/DosyaListesi, MuvekkillerListesi | Bu sekme okundu ve bir başlık tekrarladığı için yalnız okunur. | YINELENEN |
| dosya/SureBlok.tsx:12,91,98 | Yazma kapalı. Bir kopya revizyon… / Süre listesi okunmadı. / Hücredeki cümle | Süreyi kaydetmek için önce büroyu açın ve adınızı seçin. / Süre listesi şu an gösterilemiyor. / Dosyadaki cümle |
Still after-merge wiring (off-limits Mali): src/ui/ekranlar/mali/MaliSayfa.tsx:151 "Masraf defteri bu okumada yok / Kaydedilmedi. Deftere yazılmadı." -> "Masraf defteri şu an gösterilemiyor / Sayfayı yenileyip yeniden deneyin."; :91 "{sekme} okunmadı" -> "{sekme} şu an gösterilemiyor". When applied, delete the MaliSayfa entry from IZIN in src/ui/dilYasaklari.test.ts. Eşleşmemiş "satır" words: not mine.
