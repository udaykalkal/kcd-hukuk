# KCD İçtihat hizmeti

Yargıtay, Danıştay, Anayasa Mahkemesi ve UYAP Emsal kararları (açık veri seti `mrfg/turkish-court-decisions`, CC0, kimlik
bilgileri maskeli) üzerinde **kendi cihazınızda çalışan** tam metin arama. Hiçbir sorgu dışarıya gitmez; internete yalnız
**indirirken** çıkar (huggingface.co). Tek dosya: `ictihat.py`.

## Kurulum (bir kez)

Python 3.9 veya üstü gerekir.

```bash
python3 -m venv venv
venv/bin/pip install -r requirements.txt   # pyarrow + tantivy
```

## Çalıştırma

```bash
venv/bin/python ictihat.py sunucu
```

Bir **erişim anahtarı** üretilir ve yalnız `ictihat_veri/ayar.json` içinde durur (günlüğe ve ekrana yazılmaz; görmek için `ictihat.py anahtar`). Program (uygulama) bu adresle ve anahtarla
bağlanır: `http://127.0.0.1:8765`.

Başka cihazların (telefon, ikinci bilgisayar) kullanması için: `sunucu --herkese` ile açın, ağdaki adresinizi ve anahtarı onlara
verin. Anahtarı bilmeyen kimse kararlara ulaşamaz; yine de hizmeti **internete açmayın** (yalnız ofis ağı veya VPN).

Docker ile: `docker build -t kcd-ictihat . && docker run -p 8765:8765 -v kcd-ictihat:/veri kcd-ictihat`

## Ne indirilecek? (kaynak kaynak)

Her kaynak ayrı bir dosyadır (`ictihat_veri/paket/<kaynak>.db`); sildiğinizde o kaynak kalkar. Uygulamadaki **İçtihat → Kaynaklar**
ekranından veya komutla indirilir:

| Kaynak | Karar | İndirme | Diskte (yaklaşık) |
|---|---:|---:|---:|
| `aym_norm` Anayasa Mahkemesi norm denetimi | 5.563 | 27 MB | 0,1 GB |
| `aym_bb` Anayasa Mahkemesi bireysel başvuru | 17.067 | 77 MB | 0,3 GB |
| `danistay` Danıştay | 386.608 | 373 MB | 1,5 GB |
| `emsal` UYAP Emsal (yerel/istinaf) | 815.702 | 1,75 GB | 7 GB |
| `yargitay` Yargıtay | 9.820.145 | 3,3 GB | 12–22 GB |

Diskteki boyut, indirilen dosyanın yaklaşık 3,7–6,7 katıdır (arama dizini + sıkıştırılmış metin); örnekten ölçüldü, tam
indirmede değişebilir. Yer yetmezse indirme başlamaz. Yarım kalan indirme aynı komutla kaldığı yerden sürer.

```bash
venv/bin/python ictihat.py indir aym_norm danistay
venv/bin/python ictihat.py durum
venv/bin/python ictihat.py ara "kira bedelinin tespiti" --kaynak emsal
```

## Arama nasıl çalışır

- Türkçe harfler düzleştirilir: `kidem tazminati` = `kıdem tazminatı`.
- Kelimeler ek alır: `bedelinin` → `bedel…` ile başlayan kelimeler (kaba kök; tam bir Türkçe kök bulucu değil).
- `"tırnak içi"` ifade aynen aranır.
- Süzgeçler: `mahkeme=` (içinde geçen yazı), `yil_bas=`, `yil_son=`, `kaynak=`.
- Sıralama BM25'tir; anlam araması (yapay zekâ ile benzerlik) **yoktur**.

## Arama motoru: tantivy (büyük kaynaklar için)

Yargıtay gibi milyonlarca kararlık kaynaklarda SQLite FTS5 yavaş diskte dakikalar sürer (BM25 sıralaması için her kelimenin tüm
liste girişlerini okur). Bu yüzden arama, ilk N sonuç için yapılmış **tantivy** dizinine (`paket/<kaynak>.tantivy/`) taşındı.
HTTP adresleri, sonuç şekli ve Türkçe sorgu kuralları aynıdır. SQLite dosyası künyeyi ve sıkıştırılmış karar metnini tutar
(`/karar` ve sonuç parçaları oradan gelir); tantivy dizininde metin saklanmaz.

- **Hangi kaynak hangi motorla?** `GET /durum` her hazır kaynak için `"motor": "tantivy"` veya `"fts5"` yazar. Tantivy dizini
  **tamamlanmamışsa aranmaz**; kaynak eski FTS5 yoluyla aranmaya devam eder. Yeni indirilen kaynaklar baştan tantivy ile kurulur
  (FTS5 tablosu oluşturulmaz). `KCD_ICTIHAT_MOTOR=fts5` yeni paketleri eski yolla kurar.
- **Var olan paketi yeniden indirmeden dönüştürmek:** `venv/bin/python ictihat.py yeniden-dizinle yargitay`. Metni mevcut SQLite
  dosyasından sırayla okur (sabit bellek), her 100.000 kararda ekrana ilerleme yazar ve kaydeder. Durdurulursa (Ctrl+C, kesinti)
  aynı komut son kayıttan sürer. Bitince arama otomatik tantivy'ye geçer; eski FTS5 tablosu **silinmez** (yer açmak için aşağıya bakın).
- **Eski FTS5 tablosunu silip yer açmak:** `venv/bin/python ictihat.py yeniden-dizinle yargitay --fts-sil`. FTS5 tablosunu düşürür ve
  `VACUUM` yapar; VACUUM kalan verinin yaklaşık iki katı boş yer ister (yetmezse yapmaz, nedenini yazar; yer açıp yeniden çalıştırın).
- **Kaynak kullanımı:** yazıcı bellek bütçesi 1 GB (`KCD_ICTIHAT_YIGIN`, bayt), 2 iş parçacığı (`KCD_ICTIHAT_IPLIK`); 8 GB makineye uyar.
  Tantivy dizini metnin kabaca üçte biri kadar yer tutar (yapay ölçümde: 300.000 karar için 89 MB dizin, 241 MB SQLite).
- **Ölçüm:** `venv/bin/python olcum.py [N]` yapay paket kurar, iki motorun kurulum süresini, boyunu ve gecikmesini yazar.

Arama farkları (FTS5'e göre): eşleşen **küme aynıdır** (ön ek, tam ifade, mahkeme/yıl süzgeçleri, `herhangi=1`); **sıra** BM25 ile
yine puana göredir ama ön ekli kelimeler farklı puanlanır (FTS5 ön eki tek terim sayar, tantivy ön eke açılan kelimeleri ayrı terim
sayar), bu yüzden geniş sorgularda ilk 10 sıra değişebilir. Parçalar (snippet) aynıdır.

Uygunluk puanı: uzun kelimenin sonu aramada atılır (davalı → dava…). Bulunan başka kelime (dava, davacı) sorulan kelime kadar
saymaz: puan, sorulana yakınlıkla 0,6 ile 1 arasında çarpılır; sondaki t/d, p/b, k/g yumuşaması fark sayılmaz. Hangi kararların
aday olacağı yine kaba kökle belirlenir.

## Adresler (hepsi `Authorization: Bearer <anahtar>` ister; `/saglik` hariç)

`GET /saglik` · `GET /durum` · `GET /ara?q=&kaynak=&mahkeme=&yil_bas=&yil_son=&limit=&atla=&herhangi=1` ·
`GET /karar?kimlik=` · `POST /indir {"kaynak"}` · `POST /kaldir {"kaynak"}`

## Sınırlar

- Veri seti kamuya açık kararlardan derlenmiştir; eksik ve hatalı kayıt olabilir. Bir kararı **kullanmadan önce kaynağından
  doğrulayın.**
- Gönderdiğiniz arama yazısına müvekkil adı yazmayın; hizmet yerel çalışsa da bu kural uygulamada da geçerlidir.

## Test

```bash
venv/bin/python -m unittest test_ictihat
```
