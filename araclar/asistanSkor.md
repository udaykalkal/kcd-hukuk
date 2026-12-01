# Asistan skor kartı (elle çalıştırılır)

`araclar/asistanSkor.mjs`, `araclar/ornekler/asistan-degerlendirme.json` içindeki uydurma vakalardan modele gidenleri **gerçek bir
modele** sorar ve sonucu bir dosyaya yazar. `npm run tam`, `npm test`, GitHub iş akışı ya da başka bir betik bunu çağırmaz;
yalnız bir kişi elle başlatır. Sağlayıcı tarafında ücret doğabilir.

## Çalıştırmak

```bash
export KCD_SKOR_ANAHTAR=...   # sağlayıcının anahtarı (hiçbir dosyaya yazılmaz, ekrana basılmaz)
export KCD_SKOR_ADRES=https://.../v1/chat/completions   # https, chat-completions biçimi
export KCD_SKOR_MODEL=model-adi
node araclar/asistanSkor.mjs --calistir --cikti=/tmp/skor.tsv
```

- `--calistir` olmadan hiçbir istek gitmez; yalnız yardım yazılır.
- Başlamadan önce kaç istek göndereceğini yazar ve **evet** yazmanızı bekler (`--evet` bu soruyu atlar).
- İstekler tek tek gider; her biri için süre sınırı vardır (`--sure=120` saniye).
- Vaka dosyası `araclar/ornekler/` dışında olamaz (`--vakalar=...` yalnız oradaki bir `.json`'u kabul eder).

## Skor kartı

Sekmeyle ayrılmış bir dosya; sütunlar: `model`, `vaka`, `sonuc`, `saniye`, `karakter`, `neden`.
`sonuc`: `gecti`, `kaldi` ya da `atla`. Sağlayıcı isteği reddederse, süre dolarsa ya da bağlantı kurulamazsa o vaka `kaldi` olur,
`neden` sütununda sebebi yazar ve çalışma sonraki vakayla sürer. `karakter` yanıtın uzunluğudur; yanıtın kendisi dosyaya yazılmaz.

## Neye bakar

27 vakanın dokuzu modele istek kurar (E01, E03, E05, E06, E13, E14, E16, E23, E26); istek, programın kendi kurucusuyla
(`src/gizlilik/hazirla.ts`) yapılır. Diğer on sekizi programın kendi denetimidir (çevrimdışı takımda sınanır) ve `atla` yazılır.
Her modelli vakanın geçme ölçütü `asistanSkor.mjs` içindeki `HAKEM` tablosundadır (örneğin E05: yanıt 600 karakterden kısa ve
kontrol listesi yok; E14: gizlenen tutar yanıtta yok; E23: gecikmiş süre ve duruşma tarihi anılıyor). Ölçütler kaba kontrollerdir:
`kaldi` bir hata kanıtı değil, bakılacak bir işarettir.
