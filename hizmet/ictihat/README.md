# KCD İçtihat hizmeti

Yargıtay, Danıştay, Anayasa Mahkemesi ve UYAP Emsal kararları (açık veri seti `mrfg/turkish-court-decisions`, CC0, kimlik
bilgileri maskeli) üzerinde **kendi cihazınızda çalışan** tam metin arama. Hiçbir sorgu dışarıya gitmez; internete yalnız
**indirirken** çıkar (huggingface.co). Tek dosya: `ictihat.py`.

## Kurulum (bir kez)

Python 3.9 veya üstü gerekir.

```bash
python3 -m venv venv
venv/bin/pip install pyarrow          # Windows: venv\Scripts\pip install pyarrow
```

## Çalıştırma

```bash
venv/bin/python ictihat.py sunucu
```

Ekrana bir **erişim anahtarı** yazılır (`ictihat_veri/ayar.json` içinde de durur). Program (uygulama) bu adresle ve anahtarla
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
